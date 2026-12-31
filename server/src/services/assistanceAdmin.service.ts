import type { Types } from 'mongoose'
import { AssistanceProviderProfileModel } from '../models/AssistanceProviderProfile.js'
import {
  ACTIVE_JOB_STATUSES,
  AssistanceRequestModel,
  OPEN_ASSISTANCE_STATUSES,
  type PriceLine,
} from '../models/AssistanceRequest.js'
import {
  BLOCKED_ASSISTANCE_SERVICES,
  AssistanceServiceTypeModel,
  type VehicleKind,
} from '../models/AssistanceServiceType.js'
import { CoverageAreaModel } from '../models/AssistanceSettings.js'
import { AssistanceVehicleModel } from '../models/AssistanceVehicle.js'
import { ASSISTANCE_AUDIT_ACTIONS, AuditLogModel, type AuditAction } from '../models/AuditLog.js'
import { ComplaintModel } from '../models/Complaint.js'
import { DispatchOfferModel } from '../models/DispatchOffer.js'
import { ServiceDocumentModel } from '../models/ServiceDocument.js'
import { StoredFileModel } from '../models/StoredFile.js'
import { createSignedDownloadUrl } from './cloudinary.service.js'
import { getAssistanceSettings, sumPriceLines } from './assistanceConfig.service.js'
import { dispatchWave, withdrawOpenOffers } from './assistanceDispatch.service.js'
import { notify } from './notification.service.js'
import { AppError as HttpError } from '../utils/AppError.js'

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
  const [
    escalated,
    unassigned,
    active,
    openRequests,
    completed,
    cancelled,
    total,
    providersOnline,
    providersToCheck,
    openComplaints,
  ] = await Promise.all([
    AssistanceRequestModel.countDocuments({ status: 'needs_operator' }),
    AssistanceRequestModel.countDocuments({ status: 'searching' }),
    AssistanceRequestModel.countDocuments({ status: { $in: ACTIVE_JOB_STATUSES } }),
    AssistanceRequestModel.countDocuments({ status: { $in: OPEN_ASSISTANCE_STATUSES } }),
    AssistanceRequestModel.countDocuments({ status: 'closed' }),
    AssistanceRequestModel.countDocuments({ status: 'cancelled' }),
    AssistanceRequestModel.countDocuments(),
    AssistanceProviderProfileModel.countDocuments({ isOnline: true, isSuspended: false }),
    AssistanceProviderProfileModel.countDocuments({ verificationStatus: 'pending' }),
    ComplaintModel.countDocuments({
      assistanceRequest: { $exists: true },
      status: { $in: ['open', 'in_review'] },
    }),
  ])
  return {
    escalated,
    unassigned,
    active,
    providersOnline,
    providersToCheck,
    openComplaints,
    completed,
    cancelled,
    total,
    // Backward compatibility
    openRequests,
    needsOperator: escalated,
    pendingProviders: providersToCheck,
    onlineProviders: providersOnline,
  }
}

export async function getBoard() {
  const [requests, onlineProviders] = await Promise.all([
    AssistanceRequestModel.find({ status: { $in: OPEN_ASSISTANCE_STATUSES } }).sort({ createdAt: 1 }),
    AssistanceProviderProfileModel.find({
      isOnline: true,
      isSuspended: false,
      verificationStatus: 'verified',
    }).select('contactName phone skills lastLocation base.pin'),
  ])
  return {
    requests: requests.map((r) => ({
      code: r.code,
      status: r.status,
      serviceName: r.serviceName,
      isEmergency: r.isEmergency,
      area: r.location.area,
      wave: r.wave,
      createdAt: r.createdAt.getTime(),
    })),
    onlineProviders: onlineProviders.map((p) => ({
      id: p.id,
      name: p.contactName,
      phone: p.phone,
      skills: p.skills.filter((s) => s.status === 'verified').map((s) => s.key),
      location: p.lastLocation ?? p.base.pin,
    })),
  }
}

export async function listRequests(page: number, limit: number, status?: string) {
  const filter: Record<string, unknown> = {}
  if (status) filter.status = status
  const [items, total] = await Promise.all([
    AssistanceRequestModel.find(filter)
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit),
    AssistanceRequestModel.countDocuments(filter),
  ])
  return {
    items: items.map((r) => ({
      id: r.id,
      code: r.code,
      status: r.status,
      serviceName: r.serviceName,
      isEmergency: r.isEmergency,
      customerName: r.contact.name,
      area: r.location.area,
      priceTotal: r.priceTotal,
      createdAt: r.createdAt.getTime(),
    })),
    total,
    page,
    limit,
  }
}

export async function getRequest(code: string) {
  const req = await AssistanceRequestModel.findOne({ code: code.toUpperCase() })
  if (!req) throw new HttpError(404, 'Assistance request not found.')
  const offers = await DispatchOfferModel.find({ request: req._id }).sort({ wave: 1, createdAt: 1 })
  return {
    id: req.id,
    code: req.code,
    status: req.status,
    serviceKey: req.serviceKey,
    serviceName: req.serviceName,
    isEmergency: req.isEmergency,
    isSafe: req.isSafe,
    vehicle: req.vehicle,
    location: req.location,
    destination: req.destination,
    description: req.description,
    contact: req.contact,
    provider: req.provider?.toString(),
    priceLines: req.priceLines,
    priceTotal: req.priceTotal,
    priceState: req.priceState,
    photoIds: req.photoIds.map((id) => id.toString()),
    beforePhotoIds: req.beforePhotoIds.map((id) => id.toString()),
    afterPhotoIds: req.afterPhotoIds.map((id) => id.toString()),
    offers: offers.map((o) => ({
      id: o.id,
      provider: o.provider.toString(),
      wave: o.wave,
      distanceKm: o.distanceKm,
      status: o.status,
      expiresAt: o.expiresAt.getTime(),
    })),
    history: req.history.map((h) => ({
      status: h.status,
      by: h.by,
      note: h.note,
      at: h.at.getTime(),
    })),
    createdAt: req.createdAt.getTime(),
  }
}

export async function assignProvider(
  adminId: string,
  code: string,
  providerId: string,
  reason: string,
) {
  const req = await AssistanceRequestModel.findOne({ code: code.toUpperCase() })
  if (!req) throw new HttpError(404, 'Assistance request not found.')
  if (!['searching', 'needs_operator', 'no_provider'].includes(req.status)) {
    throw new HttpError(409, 'Request is already assigned or finished.')
  }
  const provider = await AssistanceProviderProfileModel.findById(providerId)
  if (!provider || provider.isSuspended || provider.verificationStatus !== 'verified') {
    throw new HttpError(400, 'Provider is not eligible for assignment.')
  }
  if (!provider.skills.some((s) => s.key === req.serviceKey && s.status === 'verified')) {
    throw new HttpError(400, 'Provider is not verified for this skill.')
  }
  const busy = await AssistanceRequestModel.exists({
    provider: provider._id,
    status: { $in: ACTIVE_JOB_STATUSES },
  })
  if (busy) throw new HttpError(409, 'Provider already has an active job.')

  const updated = await AssistanceRequestModel.findOneAndUpdate(
    { _id: req._id, status: req.status },
    {
      $set: {
        status: 'assigned',
        provider: provider._id,
        providerUser: provider.user,
        assignedAt: new Date(),
      },
      $push: { history: { status: 'assigned', by: 'admin', note: reason, at: new Date() } },
    },
    { returnDocument: 'after' },
  )
  if (!updated) throw new HttpError(409, 'Request status changed.')
  await withdrawOpenOffers(updated._id)
  await logAudit(adminId, 'assistance_request.assigned', updated._id, updated.code, reason)
  await notify([
    {
      user: updated.customer,
      kind: 'assistance',
      title: 'Provider assigned',
      body: `${provider.contactName} has been assigned to ${updated.code}.`,
      link: `/assistance/requests/${updated.code}`,
    },
    {
      user: provider.user,
      kind: 'assistance',
      title: 'New assigned job',
      body: `SeatGo assigned request ${updated.code} to you.`,
      link: `/provider/assistance/jobs/${updated.code}`,
    },
  ])
  return getRequest(updated.code)
}

export async function restartDispatch(_adminId: string, code: string, reason: string) {
  const req = await AssistanceRequestModel.findOne({ code: code.toUpperCase() })
  if (!req) throw new HttpError(404, 'Assistance request not found.')
  if (!['needs_operator', 'no_provider'].includes(req.status)) {
    throw new HttpError(409, 'Only unassigned requests can restart dispatch.')
  }
  const settings = await getAssistanceSettings()
  req.status = 'searching'
  req.wave = 1
  req.currentRadiusKm = settings.startRadiusKm
  req.history.push({ status: 'searching', by: 'admin', note: reason, at: new Date() })
  await req.save()
  await dispatchWave(req._id, { startWave: 1, startRadiusKm: settings.startRadiusKm })
  return getRequest(req.code)
}

export async function cancelRequest(adminId: string, code: string, reason: string) {
  const req = await AssistanceRequestModel.findOne({ code: code.toUpperCase() })
  if (!req) throw new HttpError(404, 'Assistance request not found.')
  if (!OPEN_ASSISTANCE_STATUSES.includes(req.status)) {
    throw new HttpError(409, 'Request is already finished.')
  }
  req.status = 'cancelled'
  req.cancelledBy = 'admin'
  req.cancellationFeeRs = 0
  req.cancellationReason = reason
  req.history.push({ status: 'cancelled', by: 'admin', note: reason, at: new Date() })
  await req.save()
  await withdrawOpenOffers(req._id)
  await logAudit(adminId, 'assistance_request.cancelled', req._id, req.code, reason)
  return getRequest(req.code)
}

export async function adjustPrice(
  _adminId: string,
  code: string,
  lines: PriceLine[],
  reason: string,
) {
  const req = await AssistanceRequestModel.findOne({ code: code.toUpperCase() })
  if (!req) throw new HttpError(404, 'Assistance request not found.')
  if (req.status === 'cancelled') throw new HttpError(409, 'Cannot adjust a cancelled request.')
  const prevTotal = req.priceTotal
  req.priceLines = lines
  req.priceTotal = sumPriceLines(lines)
  req.history.push({
    status: req.status,
    by: 'admin',
    note: `Price adjusted from ₹${prevTotal ?? 0} to ₹${req.priceTotal}: ${reason}`,
    at: new Date(),
  })
  await req.save()
  return getRequest(req.code)
}

export async function getRequestFileUrl(adminId: string, code: string, fileId: string) {
  const req = await AssistanceRequestModel.findOne({ code: code.toUpperCase() })
  if (!req) throw new HttpError(404, 'Assistance request not found.')
  const file = await StoredFileModel.findOne({ _id: fileId, status: 'active' })
  if (!file) throw new HttpError(404, 'File not found.')
  await logAudit(adminId, 'assistance_file.accessed', file._id, `${req.code} file`)
  return createSignedDownloadUrl({
    publicId: file.publicId,
    resourceType: file.resourceType,
    format: file.format,
  })
}

export async function listProviders(page: number, limit: number, status?: string) {
  const filter: Record<string, unknown> = {}
  if (status === 'suspended') filter.isSuspended = true
  else if (status) filter.verificationStatus = status

  const [items, total] = await Promise.all([
    AssistanceProviderProfileModel.find(filter)
      .sort({ submittedAt: 1, createdAt: 1 })
      .skip((page - 1) * limit)
      .limit(limit),
    AssistanceProviderProfileModel.countDocuments(filter),
  ])
  return {
    items: items.map((p) => ({
      id: p.id,
      contactName: p.contactName,
      businessName: p.businessName,
      phone: p.phone,
      verificationStatus: p.verificationStatus,
      isSuspended: p.isSuspended,
      isOnline: p.isOnline,
      completedJobs: p.completedJobs,
      ratingAverage: p.ratingAverage,
    })),
    total,
    page,
    limit,
  }
}

export async function getProvider(id: string) {
  const provider = await AssistanceProviderProfileModel.findById(id)
  if (!provider) throw new HttpError(404, 'Provider not found.')
  const [vehicles, documents] = await Promise.all([
    AssistanceVehicleModel.find({ provider: provider._id }),
    ServiceDocumentModel.find({ service: 'assistance', provider: provider._id }),
  ])
  return {
    id: provider.id,
    contactName: provider.contactName,
    businessName: provider.businessName,
    phone: provider.phone,
    address: provider.address,
    skills: provider.skills,
    verificationStatus: provider.verificationStatus,
    rejectionReason: provider.rejectionReason,
    isSuspended: provider.isSuspended,
    suspensionReason: provider.suspensionReason,
    isOnline: provider.isOnline,
    completedJobs: provider.completedJobs,
    cancelledJobs: provider.cancelledJobs,
    ratingAverage: provider.ratingAverage,
    ratingCount: provider.ratingCount,
    vehicles: vehicles.map((v) => ({
      id: v.id,
      label: v.label,
      registration: v.registration,
      kind: v.kind,
      canTow: v.canTow,
      towCapacityKg: v.towCapacityKg,
      revision: v.revision,
      status: v.status,
    })),
    documents: documents.map((d) => ({
      id: d.id,
      vehicle: d.vehicle?.toString(),
      kind: d.kind,
      fileName: d.fileName,
      expiresOn: d.expiresOn,
      status: d.status,
      rejectionReason: d.rejectionReason,
    })),
  }
}

export async function decideProviderVerification(
  adminId: string,
  providerId: string,
  decision: { status: 'verified' | 'rejected'; reason?: string },
) {
  const provider = await AssistanceProviderProfileModel.findById(providerId)
  if (!provider) throw new HttpError(404, 'Provider not found.')
  if (decision.status === 'rejected' && !decision.reason) {
    throw new HttpError(400, 'A reason is required when rejecting.')
  }
  if (decision.status === 'verified') {
    const docs = await ServiceDocumentModel.find({
      service: 'assistance',
      provider: provider._id,
      vehicle: { $exists: false },
    })
    if (docs.some((d) => d.status !== 'approved')) {
      throw new HttpError(409, 'Approve all provider documents before verifying.')
    }
    provider.verifiedAt = new Date()
  }
  provider.verificationStatus = decision.status
  provider.rejectionReason = decision.status === 'rejected' ? decision.reason : undefined
  await provider.save()

  await logAudit(
    adminId,
    decision.status === 'verified' ? 'assistance_provider.verified' : 'assistance_provider.rejected',
    provider._id,
    provider.contactName,
    decision.reason,
  )
  await notify([
    {
      user: provider.user,
      kind: 'assistance',
      title: decision.status === 'verified' ? 'Assistance profile verified' : 'Assistance profile rejected',
      body:
        decision.status === 'verified'
          ? 'You can now go online once at least one skill is verified.'
          : decision.reason ?? 'Please review and resubmit.',
      link: '/provider/assistance',
    },
  ])
  return getProvider(provider.id)
}

export async function decideSkill(
  _adminId: string,
  providerId: string,
  skillKey: string,
  decision: { status: 'verified' | 'rejected'; reason?: string },
) {
  const provider = await AssistanceProviderProfileModel.findById(providerId)
  if (!provider) throw new HttpError(404, 'Provider not found.')
  const skill = provider.skills.find((s) => s.key === skillKey)
  if (!skill) throw new HttpError(404, 'Skill not found on provider profile.')
  if (decision.status === 'verified') {
    const service = await AssistanceServiceTypeModel.findOne({ key: skillKey })
    if (service?.requiresTow) {
      const approvedTow = await AssistanceVehicleModel.exists({
        provider: provider._id,
        canTow: true,
        status: 'approved',
      })
      if (!approvedTow) {
        throw new HttpError(409, 'An approved tow-capable vehicle is required for this skill.')
      }
    }
  }
  skill.status = decision.status
  skill.rejectionReason = decision.status === 'rejected' ? decision.reason : undefined
  skill.decidedAt = new Date()
  await provider.save()
  return getProvider(provider.id)
}

export async function setSuspension(
  adminId: string,
  providerId: string,
  input: { isSuspended: boolean; reason?: string },
) {
  const provider = await AssistanceProviderProfileModel.findById(providerId)
  if (!provider) throw new HttpError(404, 'Provider not found.')
  provider.isSuspended = input.isSuspended
  provider.suspensionReason = input.isSuspended ? input.reason : undefined
  provider.suspendedAt = input.isSuspended ? new Date() : undefined
  if (input.isSuspended) provider.isOnline = false
  await provider.save()

  await logAudit(
    adminId,
    input.isSuspended ? 'assistance_provider.suspended' : 'assistance_provider.reactivated',
    provider._id,
    provider.contactName,
    input.reason,
  )
  return getProvider(provider.id)
}

export async function decideVehicle(
  adminId: string,
  vehicleId: string,
  decision: { status: 'approved' | 'rejected'; revision: number; reason?: string },
) {
  const vehicle = await AssistanceVehicleModel.findById(vehicleId)
  if (!vehicle) throw new HttpError(404, 'Vehicle not found.')
  if (vehicle.revision !== decision.revision) {
    throw new HttpError(409, 'This vehicle was updated since you opened it. Please refresh.')
  }
  vehicle.status = decision.status
  vehicle.rejectionReason = decision.status === 'rejected' ? decision.reason : undefined
  vehicle.decidedAt = new Date()
  await vehicle.save()
  await logAudit(
    adminId,
    decision.status === 'approved' ? 'assistance_vehicle.approved' : 'assistance_vehicle.rejected',
    vehicle._id,
    vehicle.registration,
    decision.reason,
  )
  return vehicle
}

export async function decideDocument(
  adminId: string,
  docId: string,
  decision: { status: 'approved' | 'rejected'; reason?: string },
) {
  const doc = await ServiceDocumentModel.findOne({ _id: docId, service: 'assistance' })
  if (!doc) throw new HttpError(404, 'Document not found.')
  if (doc.status !== 'pending') throw new HttpError(409, 'This document has already been decided.')
  if (decision.status === 'rejected' && !decision.reason) {
    throw new HttpError(400, 'A reason is required when rejecting.')
  }
  doc.status = decision.status
  doc.rejectionReason = decision.status === 'rejected' ? decision.reason : undefined
  doc.decidedBy = adminId as unknown as typeof doc.decidedBy
  doc.decidedAt = new Date()
  await doc.save()
  return { id: doc.id, kind: doc.kind, status: doc.status, rejectionReason: doc.rejectionReason }
}

export async function getDocumentDownloadUrl(adminId: string, docId: string) {
  const doc = await ServiceDocumentModel.findOne({ _id: docId, service: 'assistance' })
  if (!doc) throw new HttpError(404, 'Document not found.')
  const file = await StoredFileModel.findOne({ _id: doc.file, status: 'active' })
  if (!file) throw new HttpError(404, 'File not found.')
  await logAudit(adminId, 'assistance_file.accessed', file._id, `${doc.kind} document`)
  return createSignedDownloadUrl({
    publicId: file.publicId,
    resourceType: file.resourceType,
    format: file.format,
  })
}

export async function listServices() {
  return AssistanceServiceTypeModel.find().sort({ name: 1 })
}

export async function createService(
  adminId: string,
  input: {
    key: string
    name: string
    description: string
    vehicleKinds: VehicleKind[]
    needsDestination: boolean
    requiresTow?: boolean
    callOutCharge?: number
    perKmRate?: number
    isActive: boolean
  },
) {
  if (BLOCKED_ASSISTANCE_SERVICES.has(input.key)) {
    throw new HttpError(400, 'Fuel delivery is held back until legally approved.')
  }
  const existing = await AssistanceServiceTypeModel.exists({ key: input.key })
  if (existing) throw new HttpError(409, 'A service with this key already exists.')
  const created = await AssistanceServiceTypeModel.create(input)
  await logAudit(adminId, 'assistance_service.created', created._id, created.key)
  return created
}

export async function updateService(
  adminId: string,
  key: string,
  input: {
    name: string
    description: string
    vehicleKinds: VehicleKind[]
    needsDestination: boolean
    requiresTow?: boolean
    callOutCharge?: number
    perKmRate?: number
    isActive: boolean
  },
) {
  if (BLOCKED_ASSISTANCE_SERVICES.has(key)) {
    throw new HttpError(400, 'Fuel delivery is held back until legally approved.')
  }
  const updated = await AssistanceServiceTypeModel.findOneAndUpdate(
    { key },
    { $set: input },
    { returnDocument: 'after' },
  )
  if (!updated) throw new HttpError(404, 'Service not found.')
  await logAudit(adminId, 'assistance_service.updated', updated._id, updated.key)
  return updated
}

export async function listAreas() {
  return CoverageAreaModel.find({ service: 'assistance' }).sort({ name: 1 })
}

export async function createArea(name: string) {
  const existing = await CoverageAreaModel.exists({
    service: 'assistance',
    name: new RegExp(`^${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i'),
  })
  if (existing) throw new HttpError(409, 'Area already exists.')
  return CoverageAreaModel.create({ service: 'assistance', name, isActive: true })
}

export async function setAreaStatus(id: string, isActive: boolean) {
  const area = await CoverageAreaModel.findOneAndUpdate(
    { _id: id, service: 'assistance' },
    { $set: { isActive } },
    { returnDocument: 'after' },
  )
  if (!area) throw new HttpError(404, 'Area not found.')
  return area
}

export async function readSettings() {
  return getAssistanceSettings()
}

export async function updateSettings(
  adminId: string,
  input: Record<string, unknown>,
) {
  const maxR = Number(input.maxRadiusKm)
  const startR = Number(input.startRadiusKm)
  if (Number.isFinite(maxR) && Number.isFinite(startR) && maxR < startR) {
    throw new HttpError(400, 'maxRadiusKm must be greater than or equal to startRadiusKm.')
  }
  const updated = await (await getAssistanceSettings()).set(input).save()
  await logAudit(adminId, 'assistance_settings.updated', updated._id, 'assistance settings')
  return updated
}

export async function listComplaints(page: number, limit: number) {
  const filter = { assistanceRequest: { $exists: true } }
  const [items, total] = await Promise.all([
    ComplaintModel.find(filter)
      .sort({ createdAt: 1 })
      .skip((page - 1) * limit)
      .limit(limit),
    ComplaintModel.countDocuments(filter),
  ])
  return { items, total, page, limit }
}

export async function decideComplaint(
  adminId: string,
  id: string,
  input: { status: 'in_review' | 'resolved' | 'dismissed'; resolution?: string },
) {
  const complaint = await ComplaintModel.findOne({
    _id: id,
    assistanceRequest: { $exists: true },
  })
  if (!complaint) throw new HttpError(404, 'Complaint not found.')
  if (complaint.status === 'resolved' || complaint.status === 'dismissed') {
    throw new HttpError(409, 'This complaint is already closed.')
  }
  if ((input.status === 'resolved' || input.status === 'dismissed') && !input.resolution) {
    throw new HttpError(400, 'A resolution note is required when closing a complaint.')
  }
  complaint.status = input.status
  complaint.resolution = input.resolution
  complaint.handledBy = adminId as unknown as typeof complaint.handledBy
  await complaint.save()
  await logAudit(adminId, 'assistance_complaint.updated', complaint._id, complaint.status)
  return complaint
}

export async function listAudit(page: number, limit: number) {
  const filter = { action: { $in: [...ASSISTANCE_AUDIT_ACTIONS] } }
  const [items, total] = await Promise.all([
    AuditLogModel.find(filter)
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit),
    AuditLogModel.countDocuments(filter),
  ])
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
  return AssistanceRequestModel.aggregate([
    { $match: match },
    {
      $group: {
        _id: '$serviceKey',
        count: { $sum: 1 },
        completed: {
          $sum: { $cond: [{ $in: ['$status', ['completed', 'closed']] }, 1, 0] },
        },
        cancelled: { $sum: { $cond: [{ $eq: ['$status', 'cancelled'] }, 1, 0] } },
        totalAmount: { $sum: { $ifNull: ['$priceTotal', 0] } },
      },
    },
    { $sort: { count: -1 } },
  ])
}
