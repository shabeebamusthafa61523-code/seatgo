import type { Types } from 'mongoose'
import { AuditLogModel, RENTAL_AUDIT_ACTIONS, type AuditAction } from '../models/AuditLog.js'
import { ComplaintModel } from '../models/Complaint.js'
import { RentalBookingModel } from '../models/RentalBooking.js'
import { RentalCategoryModel } from '../models/RentalCategory.js'
import { RentalOperatorProfileModel } from '../models/RentalOperatorProfile.js'
import { RentalVehicleModel } from '../models/RentalVehicle.js'
import { RenterVerificationModel } from '../models/RenterVerification.js'
import { ServiceDocumentModel } from '../models/ServiceDocument.js'
import { StoredFileModel } from '../models/StoredFile.js'
import { AppError } from '../utils/AppError.js'
import { createSignedDownloadUrl } from './cloudinary.service.js'
import { notify } from './notification.service.js'
import { getRentalSettings, releaseBookingSlots } from './rentalConfig.service.js'
import { UserModel } from '../models/User.js'
import {
  serializeBookingFull,
  serializeDocRequirements,
  serializeOperatorProfile,
  serializeServiceDocument,
  serializeSettings,
  serializeVehicle,
} from './rentalSerializers.js'

async function logAudit(
  adminId: string,
  action: AuditAction,
  target: Types.ObjectId,
  summary: string,
  reason?: string,
) {
  await AuditLogModel.create({ admin: adminId, action, target, summary, reason })
}

export async function getStats() {
  const soon = new Date()
  soon.setDate(soon.getDate() + 30)
  const soonIso = soon.toISOString().slice(0, 10)
  const todayIso = new Date().toISOString().slice(0, 10)

  const [
    operators,
    verifiedOperators,
    operatorsToCheck,
    rentersToCheck,
    vehicles,
    vehiclesToCheck,
    papersExpiring,
    activeBookings,
    upcomingBookings,
    overdueBookings,
    cancelledBookings,
    openBookings,
    disputedBookings,
    openComplaints,
    claimsAgg,
    moneyAgg,
  ] = await Promise.all([
    RentalOperatorProfileModel.countDocuments(),
    RentalOperatorProfileModel.countDocuments({ verificationStatus: 'verified' }),
    RentalOperatorProfileModel.countDocuments({ verificationStatus: 'pending' }),
    RenterVerificationModel.countDocuments({ status: 'pending' }),
    RentalVehicleModel.countDocuments(),
    RentalVehicleModel.countDocuments({ status: 'pending' }),
    ServiceDocumentModel.countDocuments({
      service: 'rental',
      status: 'approved',
      expiresOn: { $gte: todayIso, $lte: soonIso },
    }),
    RentalBookingModel.countDocuments({ status: 'handed_over' }),
    RentalBookingModel.countDocuments({ status: 'confirmed' }),
    RentalBookingModel.countDocuments({ status: 'overdue' }),
    RentalBookingModel.countDocuments({ status: 'cancelled' }),
    RentalBookingModel.countDocuments({
      status: { $in: ['pending_approval', 'confirmed', 'handed_over', 'overdue'] },
    }),
    RentalBookingModel.countDocuments({ status: 'disputed' }),
    ComplaintModel.countDocuments({
      rentalBooking: { $exists: true },
      status: { $in: ['open', 'in_review'] },
    }),
    RentalBookingModel.aggregate<{ count: number }>([
      { $unwind: '$claims' },
      { $match: { 'claims.status': { $in: ['submitted', 'contested'] } } },
      { $count: 'count' },
    ]),
    RentalBookingModel.aggregate<{ revenue: number; commission: number; transactions: number }>([
      {
        $match: {
          status: { $in: ['confirmed', 'handed_over', 'overdue', 'returned', 'inspected', 'disputed', 'closed'] },
        },
      },
      {
        $group: {
          _id: null,
          revenue: { $sum: '$rentAmount' },
          commission: {
            $sum: { $round: [{ $multiply: ['$rentAmount', { $divide: ['$commissionPercent', 100] }] }, 0] },
          },
          transactions: { $sum: 1 },
        },
      },
    ]),
  ])

  const openClaims = claimsAgg[0]?.count ?? 0
  const money = moneyAgg[0] ?? { revenue: 0, commission: 0, transactions: 0 }

  return {
    operators,
    verifiedOperators,
    operatorsToCheck,
    rentersToCheck,
    vehicles,
    vehiclesToCheck,
    papersExpiring,
    activeBookings,
    upcomingBookings,
    overdueBookings,
    cancelledBookings,
    openClaims,
    openComplaints,
    revenue: money.revenue,
    commission: money.commission,
    transactions: money.transactions,
    // Backward compatibility
    pendingOperators: operatorsToCheck,
    pendingVehicles: vehiclesToCheck,
    openBookings,
    disputedBookings,
  }
}

export async function listOperators(page: number, limit: number, status?: string) {
  const filter: Record<string, unknown> = {}
  if (status === 'suspended') filter.isSuspended = true
  else if (status) filter.verificationStatus = status
  const [ops, total] = await Promise.all([
    RentalOperatorProfileModel.find(filter)
      .sort({ submittedAt: 1, createdAt: 1 })
      .skip((page - 1) * limit)
      .limit(limit),
    RentalOperatorProfileModel.countDocuments(filter),
  ])
  const counts = await RentalVehicleModel.aggregate<{ _id: Types.ObjectId; count: number }>([
    { $match: { operator: { $in: ops.map((o) => o._id) } } },
    { $group: { _id: '$operator', count: { $sum: 1 } } },
  ])
  const countMap = new Map(counts.map((c) => [c._id.toString(), c.count]))
  const items = ops.map((op) => ({
    id: op.id,
    name: op.businessName ?? op.contactName,
    businessName: op.businessName,
    kind: op.operatorType,
    operatorType: op.operatorType,
    status: op.verificationStatus,
    verificationStatus: op.verificationStatus,
    isSuspended: op.isSuspended,
    vehicles: countMap.get(op.id) ?? 0,
  }))
  return { items, total, page, limit }
}

export async function getOperator(id: string) {
  const operator = await RentalOperatorProfileModel.findById(id)
  if (!operator) throw new AppError(404, 'Operator not found.')
  const [vehicles, documents] = await Promise.all([
    RentalVehicleModel.find({ operator: operator._id }),
    ServiceDocumentModel.find({ service: 'rental', provider: operator._id, vehicle: { $exists: false } }).sort({ createdAt: -1 }),
  ])
  return serializeOperatorProfile(operator, { documents, vehicles })
}

export async function verifyOperator(
  adminId: string,
  id: string,
  decision: { status: 'verified' | 'rejected'; reason?: string },
) {
  const op = await RentalOperatorProfileModel.findById(id)
  if (!op) throw new AppError(404, 'Operator not found.')
  if (decision.status === 'rejected' && !decision.reason) {
    throw new AppError(400, 'A reason is required when rejecting.')
  }
  if (decision.status === 'verified') {
    const [settings, docs] = await Promise.all([
      getRentalSettings(),
      ServiceDocumentModel.find({
        service: 'rental',
        provider: op._id,
        vehicle: { $exists: false },
      }),
    ])
    const approvedKinds = new Set(docs.filter((d) => d.status === 'approved').map((d) => d.kind))
    const missing = settings.requiredOperatorDocuments.filter((k) => !approvedKinds.has(k))
    if (missing.length > 0) {
      throw new AppError(
        409,
        `Approve all required operator documents before verifying (missing: ${missing.join(', ')}).`,
      )
    }
    if (docs.some((d) => d.status !== 'approved')) {
      throw new AppError(409, 'Approve all operator documents before verifying.')
    }
    op.verifiedAt = new Date()
  }
  op.verificationStatus = decision.status
  op.rejectionReason = decision.status === 'rejected' ? decision.reason : undefined
  await op.save()
  await logAudit(
    adminId,
    decision.status === 'verified' ? 'rental_operator.verified' : 'rental_operator.rejected',
    op._id,
    op.businessName ?? op.contactName,
    decision.reason,
  )
  await notify([
    {
      user: op.user,
      kind: 'rental',
      title:
        decision.status === 'verified'
          ? 'Rental operator profile verified'
          : 'Rental operator verification rejected',
      body:
        decision.status === 'verified'
          ? 'Your operator profile is verified. Customers can now see your approved vehicles.'
          : decision.reason ?? 'Please review the rejection reason and resubmit.',
      link: '/rental/operator/verification',
    },
  ])
  return getOperator(op.id)
}

export async function suspendOperator(
  adminId: string,
  id: string,
  input: { isSuspended: boolean; reason?: string },
) {
  const op = await RentalOperatorProfileModel.findById(id)
  if (!op) throw new AppError(404, 'Operator not found.')
  op.isSuspended = input.isSuspended
  op.suspensionReason = input.isSuspended ? input.reason : undefined
  op.suspendedAt = input.isSuspended ? new Date() : undefined
  await op.save()
  await logAudit(
    adminId,
    input.isSuspended ? 'rental_operator.suspended' : 'rental_operator.reactivated',
    op._id,
    op.businessName ?? op.contactName,
    input.reason,
  )
  return getOperator(op.id)
}

export async function listVehicles(page: number, limit: number, status?: string) {
  const filter: Record<string, unknown> = {}
  if (status === 'expiring') {
    const soon = new Date()
    soon.setDate(soon.getDate() + 30)
    const todayIso = new Date().toISOString().slice(0, 10)
    const soonIso = soon.toISOString().slice(0, 10)
    const expiringDocs = await ServiceDocumentModel.find({
      service: 'rental',
      vehicle: { $exists: true },
      status: 'approved',
      expiresOn: { $gte: todayIso, $lte: soonIso },
    }).select('vehicle')
    filter._id = { $in: expiringDocs.map((d) => d.vehicle).filter(Boolean) }
  } else if (status) {
    filter.status = status
  }
  const [vehicles, total] = await Promise.all([
    RentalVehicleModel.find(filter)
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit),
    RentalVehicleModel.countDocuments(filter),
  ])
  const [ops, docs] = await Promise.all([
    RentalOperatorProfileModel.find({ _id: { $in: vehicles.map((v) => v.operator) } }).select('businessName contactName'),
    ServiceDocumentModel.find({
      service: 'rental',
      vehicle: { $in: vehicles.map((v) => v._id) },
      expiresOn: { $exists: true },
    }).select('vehicle expiresOn'),
  ])
  const opMap = new Map(ops.map((o) => [o.id, o.businessName ?? o.contactName]))
  const expiryMap = new Map<string, string>()
  for (const d of docs) {
    if (!d.vehicle || !d.expiresOn) continue
    const key = d.vehicle.toString()
    const cur = expiryMap.get(key)
    if (!cur || d.expiresOn < cur) expiryMap.set(key, d.expiresOn)
  }
  const items = vehicles.map((v) => ({
    id: v.id,
    _id: v.id,
    name: v.name,
    registration: v.registration,
    operatorName: opMap.get(v.operator.toString()) ?? 'Operator',
    status: v.status,
    nextExpiry: expiryMap.get(v.id),
  }))
  return { items, total, page, limit }
}

export async function getVehicle(id: string) {
  const vehicle = await RentalVehicleModel.findById(id)
  if (!vehicle) throw new AppError(404, 'Vehicle not found.')
  const [documents, op] = await Promise.all([
    ServiceDocumentModel.find({ service: 'rental', vehicle: vehicle._id }).sort({ createdAt: -1 }),
    RentalOperatorProfileModel.findById(vehicle.operator).select('businessName contactName'),
  ])
  return serializeVehicle(vehicle, {
    documents,
    operator: {
      id: vehicle.operator.toString(),
      name: op?.businessName ?? op?.contactName ?? 'Operator',
    },
  })
}

export async function decideVehicle(
  adminId: string,
  id: string,
  decision: { status: 'approved' | 'rejected'; revision: number; reason?: string },
) {
  const vehicle = await RentalVehicleModel.findById(id)
  if (!vehicle) throw new AppError(404, 'Vehicle not found.')
  if (vehicle.revision !== decision.revision) {
    throw new AppError(409, 'This vehicle changed since you opened it. Please refresh.')
  }
  vehicle.status = decision.status
  vehicle.rejectionReason = decision.status === 'rejected' ? decision.reason : undefined
  vehicle.decidedAt = new Date()
  await vehicle.save()
  await logAudit(
    adminId,
    decision.status === 'approved' ? 'rental_vehicle.approved' : 'rental_vehicle.rejected',
    vehicle._id,
    vehicle.registration,
    decision.reason,
  )
  await notify([
    {
      user: vehicle.owner,
      kind: 'rental',
      title:
        decision.status === 'approved'
          ? 'Rental vehicle approved'
          : 'Rental vehicle rejected',
      body:
        decision.status === 'approved'
          ? `${vehicle.name} (${vehicle.registration}) is approved and live for bookings.`
          : `${vehicle.name} (${vehicle.registration}) was rejected: ${decision.reason ?? 'Please check details.'}`,
      link: `/rental/operator/vehicles/${vehicle.id}`,
    },
  ])
  return getVehicle(vehicle.id)
}

export async function suspendVehicle(
  adminId: string,
  id: string,
  input: { isSuspended: boolean; reason?: string },
) {
  const vehicle = await RentalVehicleModel.findById(id)
  if (!vehicle) throw new AppError(404, 'Vehicle not found.')
  vehicle.status = input.isSuspended ? 'suspended' : 'approved'
  vehicle.suspensionReason = input.isSuspended ? input.reason : undefined
  await vehicle.save()
  await logAudit(
    adminId,
    input.isSuspended ? 'rental_vehicle.rejected' : 'rental_vehicle.approved',
    vehicle._id,
    vehicle.registration,
    input.reason,
  )
  return getVehicle(vehicle.id)
}

export async function decideDocument(
  adminId: string,
  id: string,
  decision: { status: 'approved' | 'rejected'; reason?: string },
) {
  const doc = await ServiceDocumentModel.findOne({ _id: id, service: 'rental' })
  if (!doc) throw new AppError(404, 'Document not found.')
  if (doc.status !== 'pending') throw new AppError(409, 'Document already decided.')
  doc.status = decision.status
  doc.rejectionReason = decision.status === 'rejected' ? decision.reason : undefined
  doc.decidedBy = adminId as unknown as typeof doc.decidedBy
  doc.decidedAt = new Date()
  await doc.save()
  return doc
}

export async function getDocumentDownloadUrl(adminId: string, id: string) {
  const doc = await ServiceDocumentModel.findOne({ _id: id, service: 'rental' })
  if (!doc) throw new AppError(404, 'Document not found.')
  const file = await StoredFileModel.findOne({ _id: doc.file, status: 'active' })
  if (!file) throw new AppError(404, 'File not found.')
  await logAudit(adminId, 'rental_file.accessed', file._id, `${doc.kind} document`)
  return createSignedDownloadUrl({
    publicId: file.publicId,
    resourceType: file.resourceType,
    format: file.format,
  })
}

export async function listRenters(page: number, limit: number) {
  const [vers, total] = await Promise.all([
    RenterVerificationModel.find()
      .sort({ submittedAt: 1 })
      .skip((page - 1) * limit)
      .limit(limit),
    RenterVerificationModel.countDocuments(),
  ])
  const users = await UserModel.find({ _id: { $in: vers.map((v) => v.user) } }).select('name')
  const nameMap = new Map(users.map((u) => [u.id, u.name]))
  const items = vers.map((v) => ({
    id: v.id,
    name: nameMap.get(v.user.toString()) ?? 'Customer',
    status: v.status,
    submittedAt: v.submittedAt?.getTime(),
  }))
  return { items, total, page, limit }
}

export async function getRenter(id: string) {
  const renter = await RenterVerificationModel.findById(id)
  if (!renter) throw new AppError(404, 'Renter not found.')
  const [user, settings, docs] = await Promise.all([
    UserModel.findById(renter.user).select('name phone'),
    getRentalSettings(),
    ServiceDocumentModel.find({ service: 'rental', owner: renter.user, vehicle: { $exists: false } }).sort({ createdAt: -1 }),
  ])
  return {
    id: renter.id,
    name: user?.name ?? 'Customer',
    phone: user?.phone ?? '',
    status: renter.status,
    rejectionReason: renter.rejectionReason,
    identityFields: settings.renterIdentityFields,
    identity: renter.identity ?? {},
    requirements: serializeDocRequirements(settings.requiredRenterDocuments),
    documents: docs.map(serializeServiceDocument),
  }
}

export async function decideRenter(
  id: string,
  decision: { status: 'verified' | 'rejected'; reason?: string },
) {
  const renter = await RenterVerificationModel.findById(id)
  if (!renter) throw new AppError(404, 'Renter not found.')
  renter.status = decision.status
  renter.rejectionReason = decision.status === 'rejected' ? decision.reason : undefined
  renter.decidedAt = new Date()
  await renter.save()
  await notify([
    {
      user: renter.user,
      kind: 'rental',
      title:
        decision.status === 'verified'
          ? 'Renter verification approved'
          : 'Renter verification rejected',
      body:
        decision.status === 'verified'
          ? 'Your renter verification is approved. You can now book rental vehicles.'
          : decision.reason ?? 'Please review the reason and resubmit your documents.',
      link: '/rental/verification',
    },
  ])
  return getRenter(renter.id)
}

export async function listBookings(page: number, limit: number, status?: string) {
  const filter: Record<string, unknown> = {}
  if (status) filter.status = status
  const [bookings, total] = await Promise.all([
    RentalBookingModel.find(filter)
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit),
    RentalBookingModel.countDocuments(filter),
  ])
  const [users, ops] = await Promise.all([
    UserModel.find({ _id: { $in: bookings.map((b) => b.customer) } }).select('name'),
    RentalOperatorProfileModel.find({ _id: { $in: bookings.map((b) => b.operator) } }).select('businessName contactName'),
  ])
  const userMap = new Map(users.map((u) => [u.id, u.name]))
  const opMap = new Map(ops.map((o) => [o.id, o.businessName ?? o.contactName]))
  const items = bookings.map((b) => ({
    id: b.code,
    code: b.code,
    status: b.status,
    vehicleName: b.vehicleName,
    customerName: userMap.get(b.customer.toString()) ?? 'Customer',
    operatorName: opMap.get(b.operator.toString()) ?? 'Operator',
    startsAt: b.startsAt.getTime(),
    endsAt: b.endsAt.getTime(),
    total: b.rentAmount,
    paymentStatus: ['pending_payment', 'pending_approval'].includes(b.status) ? 'pending' : 'paid',
  }))
  return { items, total, page, limit }
}

export async function getBooking(code: string) {
  const booking = await RentalBookingModel.findOne({ code: code.toUpperCase() })
  if (!booking) throw new AppError(404, 'Booking not found.')
  return serializeBookingFull(booking, 'admin')
}

export async function cancelBooking(adminId: string, code: string, reason: string) {
  const booking = await RentalBookingModel.findOne({ code: code.toUpperCase() })
  if (!booking) throw new AppError(404, 'Booking not found.')
  if (!['pending_payment', 'pending_approval', 'confirmed'].includes(booking.status)) {
    throw new AppError(409, 'Booking can no longer be cancelled.')
  }
  booking.status = 'cancelled'
  booking.cancelledBy = 'admin'
  booking.cancellationFee = 0
  booking.cancellationReason = reason
  booking.history.push({ status: 'cancelled', by: 'admin', note: reason, at: new Date() })
  await booking.save()
  await releaseBookingSlots(booking._id)
  await logAudit(adminId, 'rental_booking.cancelled', booking._id, booking.code, reason)
  return serializeBookingFull(booking, 'admin')
}

export async function getBookingFileUrl(adminId: string, code: string, fileId: string) {
  const booking = await RentalBookingModel.findOne({ code: code.toUpperCase() })
  if (!booking) throw new AppError(404, 'Booking not found.')
  const file = await StoredFileModel.findOne({ _id: fileId, status: 'active' })
  if (!file) throw new AppError(404, 'File not found.')
  await logAudit(adminId, 'rental_file.accessed', file._id, `${booking.code} file`)
  return createSignedDownloadUrl({
    publicId: file.publicId,
    resourceType: file.resourceType,
    format: file.format,
  })
}

export async function listClaims(page: number, limit: number) {
  const filter = { 'claims.0': { $exists: true } }
  const [bookings, total] = await Promise.all([
    RentalBookingModel.find(filter)
      .sort({ updatedAt: 1 })
      .skip((page - 1) * limit)
      .limit(limit),
    RentalBookingModel.countDocuments(filter),
  ])
  const [users, ops] = await Promise.all([
    UserModel.find({ _id: { $in: bookings.map((b) => b.customer) } }).select('name'),
    RentalOperatorProfileModel.find({ _id: { $in: bookings.map((b) => b.operator) } }).select('businessName contactName'),
  ])
  const userMap = new Map(users.map((u) => [u.id, u.name]))
  const opMap = new Map(ops.map((o) => [o.id, o.businessName ?? o.contactName]))
  return {
    items: bookings.flatMap((b) =>
      b.claims.map((c) => ({
        id: c.id,
        bookingId: b.code,
        bookingCode: b.code,
        operatorName: opMap.get(b.operator.toString()) ?? 'Operator',
        customerName: userMap.get(b.customer.toString()) ?? 'Customer',
        depositAmount: b.depositAmount,
        amount: c.amount,
        status: c.status,
        createdAt: c.createdAt.getTime(),
      })),
    ),
    total,
    page,
    limit,
  }
}

export async function decideClaim(
  adminId: string,
  claimId: string,
  input: { amount: number; reason: string },
) {
  const booking = await RentalBookingModel.findOne({ 'claims.id': claimId })
  if (!booking) throw new AppError(404, 'Damage claim not found.')
  const claim = booking.claims.find((c) => c.id === claimId)!
  if (!['submitted', 'contested', 'accepted'].includes(claim.status)) {
    throw new AppError(409, 'Claim has already been decided.')
  }
  const maxAllowed = Math.min(claim.amount, booking.depositAmount)
  if (input.amount < 0 || input.amount > maxAllowed) {
    throw new AppError(400, `Decided amount must be between 0 and ${maxAllowed}.`)
  }
  claim.status = 'decided'
  claim.decidedAmount = Math.round(input.amount)
  claim.adminReason = input.reason
  claim.decidedAt = new Date()
  booking.depositRetainedAmount = Math.round(input.amount)
  booking.depositRefundedAmount = booking.depositAmount - Math.round(input.amount)
  booking.status = 'closed'
  booking.history.push({ status: 'closed', by: 'admin', note: input.reason, at: new Date() })
  await booking.save()
  await releaseBookingSlots(booking._id)
  await logAudit(adminId, 'rental_booking.resolved', booking._id, booking.code, input.reason)
  return serializeBookingFull(booking, 'admin')
}

export async function listComplaints(page: number, limit: number) {
  const filter = { rentalBooking: { $exists: true } }
  const [docs, total] = await Promise.all([
    ComplaintModel.find(filter)
      .sort({ createdAt: 1 })
      .skip((page - 1) * limit)
      .limit(limit),
    ComplaintModel.countDocuments(filter),
  ])
  const userIds = docs.flatMap((c) => [c.reporter, ...(c.against ? [c.against] : [])])
  const [users, bookings] = await Promise.all([
    UserModel.find({ _id: { $in: userIds } }).select('name'),
    RentalBookingModel.find({ _id: { $in: docs.map((c) => c.rentalBooking).filter(Boolean) } }).select('code'),
  ])
  const userMap = new Map(users.map((u) => [u.id, u.name]))
  const codeMap = new Map(bookings.map((b) => [b.id, b.code]))
  const items = docs.map((c) => ({
    id: c.id,
    reference: (c.rentalBooking && codeMap.get(c.rentalBooking.toString())) ?? '',
    category: c.category,
    description: c.description,
    status: c.status,
    resolution: c.resolution,
    reporter: {
      id: c.reporter.toString(),
      name: userMap.get(c.reporter.toString()) ?? 'User',
      role: 'customer' as const,
    },
    against: c.against
      ? { id: c.against.toString(), name: userMap.get(c.against.toString()) ?? 'Operator' }
      : undefined,
    createdAt: c.createdAt.getTime(),
  }))
  return { items, total, page, limit }
}

export async function decideComplaint(
  adminId: string,
  id: string,
  input: { status: 'in_review' | 'resolved' | 'dismissed'; resolution?: string },
) {
  const complaint = await ComplaintModel.findOne({
    _id: id,
    rentalBooking: { $exists: true },
  })
  if (!complaint) throw new AppError(404, 'Complaint not found.')
  if (complaint.status === 'resolved' || complaint.status === 'dismissed') {
    throw new AppError(409, 'Complaint is already closed.')
  }
  complaint.status = input.status
  complaint.resolution = input.resolution
  complaint.handledBy = adminId as unknown as typeof complaint.handledBy
  await complaint.save()
  await logAudit(adminId, 'rental_complaint.updated', complaint._id, complaint.status)
  return complaint
}

export async function listCategories() {
  return RentalCategoryModel.find().sort({ name: 1 })
}

export async function createCategory(input: {
  key: string
  name: string
  description: string
  seats: string
  isActive: boolean
}) {
  const exists = await RentalCategoryModel.exists({ key: input.key })
  if (exists) throw new AppError(409, 'Category key already exists.')
  return RentalCategoryModel.create(input)
}

export async function updateCategory(
  key: string,
  input: { name: string; description: string; seats: string; isActive: boolean },
) {
  const updated = await RentalCategoryModel.findOneAndUpdate(
    { key },
    { $set: input },
    { returnDocument: 'after' },
  )
  if (!updated) throw new AppError(404, 'Category not found.')
  return updated
}

export async function readSettings() {
  return serializeSettings(await getRentalSettings())
}

export async function updateSettings(adminId: string, input: Record<string, unknown>) {
  const patch: Record<string, unknown> = { ...input }
  if (typeof input.terms === 'string') {
    patch.termsRules = input.terms
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean)
    delete patch.terms
  }
  if (input.cancellation && typeof input.cancellation === 'object') {
    const c = input.cancellation as { freeHoursBefore?: number; laterChargePercent?: number }
    if (c.freeHoursBefore != null) patch.freeCancelHours = c.freeHoursBefore
    if (c.laterChargePercent != null) patch.cancellationFeePercent = c.laterChargePercent
    delete patch.cancellation
  }
  if (input.booking && typeof input.booking === 'object') {
    const b = input.booking as {
      minNoticeHours?: number
      maxDays?: number
      paymentMinutes?: number
      turnaroundMinutes?: number
    }
    if (b.minNoticeHours != null) patch.minNoticeHours = b.minNoticeHours
    if (b.maxDays != null) patch.maxDurationDays = b.maxDays
    if (b.paymentMinutes != null) patch.paymentMinutes = b.paymentMinutes
    if (b.turnaroundMinutes != null) patch.gapMinutes = b.turnaroundMinutes
    delete patch.booking
  }
  if (Array.isArray(input.renterDocuments)) {
    patch.requiredRenterDocuments = input.renterDocuments.map((d) =>
      typeof d === 'string' ? d : (d as { kind: string }).kind,
    )
    delete patch.renterDocuments
  }
  const updated = await (await getRentalSettings()).set(patch).save()
  await logAudit(adminId, 'rental_settings.updated', updated._id, 'rental settings')
  return serializeSettings(updated)
}

export async function listAudit(page: number, limit: number) {
  const filter = { action: { $in: [...RENTAL_AUDIT_ACTIONS] } }
  const [docs, total] = await Promise.all([
    AuditLogModel.find(filter)
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit),
    AuditLogModel.countDocuments(filter),
  ])
  const admins = await UserModel.find({ _id: { $in: docs.map((d) => d.admin) } }).select('name')
  const nameMap = new Map(admins.map((a) => [a.id, a.name]))
  const items = docs.map((d) => ({
    id: d.id,
    adminName: nameMap.get(d.admin.toString()) ?? 'Admin',
    action: d.action,
    subject: d.summary,
    reason: d.reason,
    createdAt: d.createdAt.getTime(),
  }))
  return { items, total, page, limit }
}

export async function getSummaryReport(from?: string, to?: string) {
  const match: Record<string, unknown> = {}
  if (from || to) {
    match.createdAt = {
      ...(from ? { $gte: new Date(from) } : {}),
      ...(to ? { $lte: new Date(to) } : {}),
    }
  }
  const [agg] = await RentalBookingModel.aggregate<{
    bookings: number
    closed: number
    cancelled: number
    totalRent: number
    totalDeposits: number
  }>([
    { $match: match },
    {
      $group: {
        _id: null,
        bookings: { $sum: 1 },
        closed: { $sum: { $cond: [{ $eq: ['$status', 'closed'] }, 1, 0] } },
        cancelled: { $sum: { $cond: [{ $eq: ['$status', 'cancelled'] }, 1, 0] } },
        totalRent: { $sum: '$rentAmount' },
        totalDeposits: { $sum: '$depositAmount' },
      },
    },
  ])
  const row = agg ?? { bookings: 0, closed: 0, cancelled: 0, totalRent: 0, totalDeposits: 0 }
  return [
    { label: 'Bookings', value: row.bookings, unit: 'count' as const },
    { label: 'Completed', value: row.closed, unit: 'count' as const },
    { label: 'Cancelled', value: row.cancelled, unit: 'count' as const },
    { label: 'Rent total', value: row.totalRent, unit: 'rupees' as const },
    { label: 'Deposits total', value: row.totalDeposits, unit: 'rupees' as const },
  ]
}
