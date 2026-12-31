import crypto from 'node:crypto'
import mongoose from 'mongoose'
import { RentalBookingModel } from '../models/RentalBooking.js'
import { RentalCalendarSlotModel } from '../models/RentalCalendarSlot.js'
import { RentalCategoryModel } from '../models/RentalCategory.js'
import { RentalOperatorProfileModel } from '../models/RentalOperatorProfile.js'
import { RentalVehicleModel, type RentalRates } from '../models/RentalVehicle.js'
import { ServiceDocumentModel } from '../models/ServiceDocument.js'
import { StoredFileModel } from '../models/StoredFile.js'
import { AppError } from '../utils/AppError.js'
import { assertOwnedFiles } from './assistanceConfig.service.js'
import { createSignedDownloadUrl } from './cloudinary.service.js'
import { notify, notifyAdmins } from './notification.service.js'
import {
  findOverlappingSlot,
  getActiveOperatorProfile,
  getRentalSettings,
  isMongoDuplicateKey,
  releaseBookingSlots,
  scheduleOverdueCheck,
} from './rentalConfig.service.js'
import {
  serializeBookingFull as serializeBooking,
  serializeOperatorProfile,
  serializeRates,
  serializeVehicle,
} from './rentalSerializers.js'

const serializeOperator = (op: Awaited<ReturnType<typeof getActiveOperatorProfile>>) =>
  serializeOperatorProfile(op)

export async function getOwnProfile(userId: string) {
  return serializeOperator(await getActiveOperatorProfile(userId))
}

export async function registerOperator(
  userId: string,
  input: {
    operatorType: 'individual' | 'business'
    businessName?: string
    contactName: string
    phone: string
    address: string
    about?: string
    areas: string[]
  },
) {
  if (input.operatorType === 'business' && !input.businessName) {
    throw new AppError(400, 'Business name is required for business operators.')
  }
  try {
    const op = await RentalOperatorProfileModel.create({
      user: userId,
      ...input,
      verificationStatus: 'unverified',
    })
    return serializeOperator(op)
  } catch (err) {
    if (isMongoDuplicateKey(err)) {
      throw new AppError(409, 'You are already registered as a rental operator.')
    }
    throw err
  }
}

export async function updateOperator(
  userId: string,
  input: {
    operatorType: 'individual' | 'business'
    businessName?: string
    contactName: string
    phone: string
    address: string
    about?: string
    areas: string[]
  },
) {
  const op = await getActiveOperatorProfile(userId)
  Object.assign(op, input)
  await op.save()
  return serializeOperator(op)
}

export async function uploadDocument(
  userId: string,
  input: { kind: string; fileId: string; expiresOn?: string },
  vehicleId?: string,
) {
  const op = await getActiveOperatorProfile(userId)
  if (input.expiresOn && input.expiresOn < new Date().toISOString().slice(0, 10)) {
    throw new AppError(400, 'Document expiry date cannot be in the past.')
  }
  const [file] = await assertOwnedFiles(userId, [input.fileId], 'rental_document')
  if (!file) throw new AppError(400, 'Uploaded document file is missing or invalid.')

  if (vehicleId) {
    const vehicle = await RentalVehicleModel.findOne({ _id: vehicleId, operator: op._id })
    if (!vehicle) throw new AppError(404, 'Vehicle not found.')
  }

  await ServiceDocumentModel.deleteMany({
    service: 'rental',
    provider: op._id,
    vehicle: vehicleId ?? { $exists: false },
    kind: input.kind,
  })
  const doc = await ServiceDocumentModel.create({
    service: 'rental',
    owner: userId,
    provider: op._id,
    vehicle: vehicleId,
    kind: input.kind,
    file: file._id,
    fileName: file.originalName,
    expiresOn: input.expiresOn,
    status: 'pending',
  })
  return {
    id: doc.id,
    kind: doc.kind,
    fileName: doc.fileName,
    expiresOn: doc.expiresOn,
    status: doc.status,
  }
}

export async function getOwnDocumentUrl(userId: string, docId: string) {
  const doc = await ServiceDocumentModel.findOne({ _id: docId, service: 'rental', owner: userId })
  if (!doc) throw new AppError(404, 'Document not found.')
  const file = await StoredFileModel.findOne({ _id: doc.file, status: 'active' })
  if (!file) throw new AppError(404, 'File not found.')
  return createSignedDownloadUrl({
    publicId: file.publicId,
    resourceType: file.resourceType,
    format: file.format,
  })
}

export async function submitVerification(userId: string) {
  const op = await getActiveOperatorProfile(userId)
  const settings = await getRentalSettings()
  const docs = await ServiceDocumentModel.find({
    service: 'rental',
    provider: op._id,
    vehicle: { $exists: false },
  }).select('kind')
  const have = new Set(docs.map((d) => d.kind))
  const missing = settings.requiredOperatorDocuments.filter((k) => !have.has(k))
  if (missing.length > 0) {
    throw new AppError(400, `Missing required documents: ${missing.join(', ')}.`)
  }
  op.verificationStatus = 'pending'
  op.submittedAt = new Date()
  op.rejectionReason = undefined
  await op.save()
  await notifyAdmins({
    kind: 'rental',
    title: 'Rental operator awaiting verification',
    body: `${op.businessName ?? op.contactName} submitted verification documents.`,
    link: `/admin/rentals/operators/${op.id}`,
  })
  return serializeOperator(op)
}

export async function listVehicles(userId: string) {
  const op = await getActiveOperatorProfile(userId)
  const settings = await getRentalSettings()
  const vehicles = await RentalVehicleModel.find({ operator: op._id }).sort({ createdAt: -1 })
  return Promise.all(vehicles.map((v) => serializeVehicle(v, { settings })))
}

export async function createVehicle(
  userId: string,
  input: {
    name: string
    description?: string
    categoryKey: string
    registration: string
    isCommercial: boolean
    year: number
    seats: number
    luggage: number
    hasAc: boolean
    transmission: 'manual' | 'automatic'
    fuel: 'petrol' | 'diesel' | 'cng' | 'electric' | 'hybrid'
    hasChauffeur?: boolean
    photoIds: string[]
  },
) {
  const op = await getActiveOperatorProfile(userId)
  if (!input.isCommercial) {
    throw new AppError(400, 'Only commercially registered vehicles can be listed for rental.')
  }
  const settings = await getRentalSettings()
  const hasChauffeur = input.hasChauffeur !== false
  if (!hasChauffeur && !settings.selfDriveEnabled) {
    throw new AppError(400, 'Self-drive rentals are not permitted. Chauffeur-driven only.')
  }
  const cat = await RentalCategoryModel.findOne({ key: input.categoryKey, isActive: true })
  if (!cat) throw new AppError(400, 'Selected category is not active.')

  const files = await assertOwnedFiles(userId, input.photoIds, 'rental_vehicle_photo')
  try {
    const created = await RentalVehicleModel.create({
      operator: op._id,
      owner: userId,
      ...input,
      registration: input.registration.toUpperCase(),
      hasChauffeur,
      photoIds: files.map((f) => f._id),
      status: 'draft',
      revision: 1,
    })
    return serializeVehicle(created)
  } catch (err) {
    if (isMongoDuplicateKey(err)) {
      throw new AppError(409, 'A vehicle with this registration number is already listed.')
    }
    throw err
  }
}

export async function updateVehicle(
  userId: string,
  vehicleId: string,
  input: {
    name: string
    description?: string
    categoryKey: string
    registration: string
    isCommercial: boolean
    year: number
    seats: number
    luggage: number
    hasAc: boolean
    transmission: 'manual' | 'automatic'
    fuel: 'petrol' | 'diesel' | 'cng' | 'electric' | 'hybrid'
    hasChauffeur?: boolean
    photoIds: string[]
  },
) {
  const op = await getActiveOperatorProfile(userId)
  const vehicle = await RentalVehicleModel.findOne({ _id: vehicleId, operator: op._id })
  if (!vehicle) throw new AppError(404, 'Vehicle not found.')
  if (!input.isCommercial) {
    throw new AppError(400, 'Only commercially registered vehicles can be listed for rental.')
  }
  const settings = await getRentalSettings()
  const hasChauffeur = input.hasChauffeur !== false
  if (!hasChauffeur && !settings.selfDriveEnabled) {
    throw new AppError(400, 'Self-drive rentals are not permitted. Chauffeur-driven only.')
  }
  const onTrip = await RentalBookingModel.exists({
    vehicle: vehicle._id,
    status: { $in: ['handed_over', 'overdue'] },
  })
  if (onTrip) throw new AppError(409, 'Cannot edit vehicle while it is on an active trip.')

  const files = await assertOwnedFiles(userId, input.photoIds, 'rental_vehicle_photo')
  const wasApproved = vehicle.status === 'approved'
  Object.assign(vehicle, input, {
    registration: input.registration.toUpperCase(),
    hasChauffeur,
    photoIds: files.map((f) => f._id),
    revision: vehicle.revision + 1,
    status: wasApproved ? 'pending' : vehicle.status,
  })
  await vehicle.save()
  if (wasApproved) {
    await notifyAdmins({
      kind: 'rental',
      title: 'Rental vehicle awaiting re-approval',
      body: `${vehicle.name} (${vehicle.registration}) was edited and needs re-approval.`,
      link: `/admin/rentals/vehicles/${vehicle.id}`,
    })
  }
  return serializeVehicle(vehicle)
}

export async function submitVehicle(userId: string, vehicleId: string) {
  const op = await getActiveOperatorProfile(userId)
  const vehicle = await RentalVehicleModel.findOne({ _id: vehicleId, operator: op._id })
  if (!vehicle) throw new AppError(404, 'Vehicle not found.')
  if (!['draft', 'rejected'].includes(vehicle.status)) {
    throw new AppError(409, 'Only draft or rejected vehicles can be submitted.')
  }
  if (!vehicle.rates) throw new AppError(400, 'Set vehicle rates before submitting.')
  if (vehicle.photoIds.length === 0) throw new AppError(400, 'Upload at least one vehicle photo.')

  const settings = await getRentalSettings()
  const docs = await ServiceDocumentModel.find({
    service: 'rental',
    provider: op._id,
    vehicle: vehicle._id,
  }).select('kind')
  const have = new Set(docs.map((d) => d.kind))
  const missing = settings.requiredVehicleDocuments.filter((k) => !have.has(k))
  if (missing.length > 0) {
    throw new AppError(400, `Missing required vehicle documents: ${missing.join(', ')}.`)
  }
  vehicle.status = 'pending'
  vehicle.rejectionReason = undefined
  await vehicle.save()
  await notifyAdmins({
    kind: 'rental',
    title: 'Rental vehicle awaiting approval',
    body: `${vehicle.name} (${vehicle.registration}) was submitted for approval.`,
    link: `/admin/rentals/vehicles/${vehicle.id}`,
  })
  return serializeVehicle(vehicle)
}

export async function setVehiclePause(userId: string, vehicleId: string, isPaused: boolean) {
  const op = await getActiveOperatorProfile(userId)
  const expected = isPaused ? 'approved' : 'paused'
  const next = isPaused ? 'paused' : 'approved'
  const updated = await RentalVehicleModel.findOneAndUpdate(
    { _id: vehicleId, operator: op._id, status: expected },
    { $set: { status: next } },
    { returnDocument: 'after' },
  )
  if (!updated) throw new AppError(409, `Vehicle must be ${expected} to change pause state.`)
  return serializeVehicle(updated)
}

export async function getVehicleRates(userId: string, vehicleId: string) {
  const op = await getActiveOperatorProfile(userId)
  const vehicle = await RentalVehicleModel.findOne({ _id: vehicleId, operator: op._id })
  if (!vehicle) throw new AppError(404, 'Vehicle not found.')
  return serializeRates(vehicle.rates)
}

export async function setVehicleRates(userId: string, vehicleId: string, rates: RentalRates) {
  if (rates.hourly == null && rates.daily == null && rates.weekly == null) {
    throw new AppError(400, 'Set at least one of hourly, daily, or weekly rate.')
  }
  const op = await getActiveOperatorProfile(userId)
  const vehicle = await RentalVehicleModel.findOne({ _id: vehicleId, operator: op._id })
  if (!vehicle) throw new AppError(404, 'Vehicle not found.')
  vehicle.rates = rates
  await vehicle.save()
  return serializeRates(vehicle.rates)
}

export async function listBlocks(userId: string, vehicleId: string, fromMs: number, toMs: number) {
  const op = await getActiveOperatorProfile(userId)
  const vehicle = await RentalVehicleModel.findOne({ _id: vehicleId, operator: op._id })
  if (!vehicle) throw new AppError(404, 'Vehicle not found.')
  const items = await RentalCalendarSlotModel.find({
    vehicle: vehicle._id,
    startsAt: { $lt: new Date(toMs) },
    blockedUntil: { $gt: new Date(fromMs) },
  }).sort({ startsAt: 1 })
  return items.map((s) => ({
    id: s.id,
    kind: s.kind,
    bookingId: s.booking?.toString(),
    startsAt: s.startsAt.getTime(),
    endsAt: s.endsAt.getTime(),
    blockedUntil: s.blockedUntil.getTime(),
    note: s.note,
  }))
}

export async function createBlock(
  userId: string,
  vehicleId: string,
  input: { kind: 'maintenance' | 'manual'; startsAt: number; endsAt: number; note?: string },
) {
  const op = await getActiveOperatorProfile(userId)
  const vehicle = await RentalVehicleModel.findOne({ _id: vehicleId, operator: op._id })
  if (!vehicle) throw new AppError(404, 'Vehicle not found.')
  const startsAt = new Date(input.startsAt)
  const endsAt = new Date(input.endsAt)
  if (endsAt <= startsAt) throw new AppError(400, 'End time must be after start time.')

  const session = await mongoose.startSession()
  let slot
  try {
    await session.withTransaction(async () => {
      // Serialize concurrent calendar writes for this vehicle.
      await RentalVehicleModel.updateOne(
        { _id: vehicle._id },
        { $inc: { calendarVersion: 1 } },
        { session },
      )
      const overlap = await findOverlappingSlot(vehicle._id, startsAt, endsAt, { session })
      if (overlap) {
        throw new AppError(409, `Overlaps with an existing ${overlap.kind} slot.`)
      }
      const [created] = await RentalCalendarSlotModel.create(
        [
          {
            vehicle: vehicle._id,
            operator: op._id,
            kind: input.kind,
            startsAt,
            endsAt,
            blockedUntil: endsAt,
            note: input.note,
          },
        ],
        { session },
      )
      slot = created
    })
  } finally {
    await session.endSession()
  }
  return slot
}

export async function deleteBlock(userId: string, vehicleId: string, blockId: string): Promise<void> {
  const op = await getActiveOperatorProfile(userId)
  const slot = await RentalCalendarSlotModel.findOne({
    _id: blockId,
    vehicle: vehicleId,
    operator: op._id,
  })
  if (!slot) throw new AppError(404, 'Calendar block not found.')
  if (!['maintenance', 'manual'].includes(slot.kind)) {
    throw new AppError(409, 'Booking and hold slots cannot be deleted manually.')
  }
  await slot.deleteOne()
}

export async function listBookings(userId: string, page: number, limit: number, group?: string) {
  const op = await getActiveOperatorProfile(userId)
  const filter: Record<string, unknown> = { operator: op._id }
  if (group === 'requests') filter.status = 'pending_approval'
  if (group === 'upcoming') filter.status = 'confirmed'
  if (group === 'active') filter.status = { $in: ['handed_over', 'overdue', 'returned', 'disputed'] }
  if (group === 'past') filter.status = { $in: ['inspected', 'closed', 'declined', 'cancelled', 'no_show', 'expired'] }

  const [items, total] = await Promise.all([
    RentalBookingModel.find(filter)
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit),
    RentalBookingModel.countDocuments(filter),
  ])
  return {
    items: await Promise.all(items.map((b) => serializeBooking(b, 'operator'))),
    total,
    page,
    limit,
  }
}

export async function getBooking(userId: string, code: string) {
  const op = await getActiveOperatorProfile(userId)
  const booking = await RentalBookingModel.findOne({ code: code.toUpperCase(), operator: op._id })
  if (!booking) throw new AppError(404, 'Booking not found.')
  return serializeBooking(booking, 'operator')
}

export async function approveBooking(
  userId: string,
  code: string,
  input: { chauffeurName?: string; chauffeurPhone?: string },
) {
  const op = await getActiveOperatorProfile(userId)
  const existing = await RentalBookingModel.findOne({
    code: code.toUpperCase(),
    operator: op._id,
    status: 'pending_approval',
  })
  if (!existing) throw new AppError(409, 'Booking cannot be approved in its current state.')
  const needsChauffeur = existing.withChauffeur !== false
  if (needsChauffeur && (!input.chauffeurName || !input.chauffeurPhone)) {
    throw new AppError(400, 'Chauffeur name and phone are required for chauffeur-driven bookings.')
  }
  const updated = await RentalBookingModel.findOneAndUpdate(
    { _id: existing._id, status: 'pending_approval' },
    {
      $set: {
        status: 'confirmed',
        chauffeurName: needsChauffeur ? input.chauffeurName : undefined,
        chauffeurPhone: needsChauffeur ? input.chauffeurPhone : undefined,
      },
      $push: { history: { status: 'confirmed', by: 'operator', at: new Date() } },
    },
    { returnDocument: 'after' },
  )
  if (!updated) throw new AppError(409, 'Booking cannot be approved in its current state.')
  await RentalCalendarSlotModel.updateMany(
    { booking: updated._id, kind: 'hold' },
    { $set: { kind: 'booking' }, $unset: { expiresAt: 1 } },
  )
  await notify([
    {
      user: updated.customer,
      kind: 'rental',
      title: 'Rental confirmed',
      body: needsChauffeur
        ? `Booking ${updated.code} is confirmed with chauffeur ${input.chauffeurName}.`
        : `Self-drive booking ${updated.code} is confirmed. Please bring your driving licence at pickup.`,
      link: `/rental/bookings/${updated.code}`,
    },
  ])
  return serializeBooking(updated, 'operator')
}

export async function declineBooking(userId: string, code: string, reason: string) {
  const op = await getActiveOperatorProfile(userId)
  const updated = await RentalBookingModel.findOneAndUpdate(
    { code: code.toUpperCase(), operator: op._id, status: 'pending_approval' },
    {
      $set: { status: 'declined', cancellationReason: reason, cancelledBy: 'operator' },
      $push: { history: { status: 'declined', by: 'operator', note: reason, at: new Date() } },
    },
    { returnDocument: 'after' },
  )
  if (!updated) throw new AppError(409, 'Booking cannot be declined in its current state.')
  await releaseBookingSlots(updated._id)
  return serializeBooking(updated, 'operator')
}

export async function cancelBooking(userId: string, code: string, reason: string) {
  const op = await getActiveOperatorProfile(userId)
  const updated = await RentalBookingModel.findOneAndUpdate(
    { code: code.toUpperCase(), operator: op._id, status: 'confirmed' },
    {
      $set: { status: 'cancelled', cancellationReason: reason, cancelledBy: 'operator' },
      $push: { history: { status: 'cancelled', by: 'operator', note: reason, at: new Date() } },
    },
    { returnDocument: 'after' },
  )
  if (!updated) throw new AppError(409, 'Only confirmed bookings can be cancelled.')
  await releaseBookingSlots(updated._id)
  await RentalOperatorProfileModel.updateOne(
    { _id: op._id },
    { $inc: { cancelledBookings: 1 } },
  )
  return serializeBooking(updated, 'operator')
}

export async function recordCondition(
  userId: string,
  code: string,
  stage: 'pickup' | 'return',
  input: { odometerKm: number; fuelPercent: number; notes?: string; photoIds: string[] },
) {
  const op = await getActiveOperatorProfile(userId)
  const booking = await RentalBookingModel.findOne({ code: code.toUpperCase(), operator: op._id })
  if (!booking) throw new AppError(404, 'Booking not found.')

  if (stage === 'pickup' && booking.status !== 'confirmed') {
    throw new AppError(409, 'Pickup condition can only be recorded while confirmed.')
  }
  if (stage === 'return' && !['handed_over', 'overdue'].includes(booking.status)) {
    throw new AppError(409, 'Return condition can only be recorded after handover.')
  }
  const existing = booking.conditionReports.find((c) => c.stage === stage)
  if (existing?.isAgreed != null) {
    throw new AppError(409, 'Customer has already answered this condition report.')
  }
  if (stage === 'return') {
    const pickup = booking.conditionReports.find((c) => c.stage === 'pickup')
    if (pickup && input.odometerKm < pickup.odometerKm) {
      throw new AppError(400, 'Return odometer reading cannot be lower than pickup reading.')
    }
  }

  const files = await assertOwnedFiles(userId, input.photoIds, 'condition_photo')
  booking.conditionReports = booking.conditionReports.filter((c) => c.stage !== stage)
  booking.conditionReports.push({
    stage,
    odometerKm: input.odometerKm,
    fuelPercent: input.fuelPercent,
    notes: input.notes,
    photoIds: files.map((f) => f._id),
    recordedAt: new Date(),
  })
  await booking.save()
  return serializeBooking(booking, 'operator')
}

export async function advanceStatus(
  userId: string,
  code: string,
  next: 'handed_over' | 'returned' | 'inspected' | 'no_show',
) {
  const op = await getActiveOperatorProfile(userId)
  const booking = await RentalBookingModel.findOne({ code: code.toUpperCase(), operator: op._id })
  if (!booking) throw new AppError(404, 'Booking not found.')

  if (next === 'handed_over') {
    if (booking.status !== 'confirmed') throw new AppError(409, 'Booking must be confirmed first.')
    const pickup = booking.conditionReports.find((c) => c.stage === 'pickup')
    if (!pickup || pickup.isAgreed == null) {
      throw new AppError(409, 'Customer must answer the pickup condition report first.')
    }
    booking.status = 'handed_over'
    await scheduleOverdueCheck(booking.id, booking.endsAt)
  } else if (next === 'returned') {
    if (!['handed_over', 'overdue'].includes(booking.status)) {
      throw new AppError(409, 'Vehicle must be handed over before marking returned.')
    }
    if (!booking.conditionReports.some((c) => c.stage === 'return')) {
      throw new AppError(409, 'Record the return condition report first.')
    }
    booking.status = 'returned'
  } else if (next === 'inspected') {
    if (booking.status !== 'returned') throw new AppError(409, 'Vehicle must be returned first.')
    booking.status = 'closed'
    booking.depositRefundedAmount = booking.depositAmount
    booking.depositRetainedAmount = 0
    await releaseBookingSlots(booking._id)
    await RentalOperatorProfileModel.updateOne(
      { _id: op._id },
      { $inc: { completedBookings: 1 } },
    )
  } else if (next === 'no_show') {
    if (booking.status !== 'confirmed' || Date.now() < booking.startsAt.getTime()) {
      throw new AppError(409, 'No-show can only be marked after the pickup time.')
    }
    booking.status = 'no_show'
    await releaseBookingSlots(booking._id)
  }

  booking.history.push({ status: booking.status, by: 'operator', at: new Date() })
  await booking.save()
  return serializeBooking(booking, 'operator')
}

export async function submitClaim(
  userId: string,
  code: string,
  input: { description: string; amount: number; photoIds: string[] },
) {
  const op = await getActiveOperatorProfile(userId)
  const booking = await RentalBookingModel.findOne({ code: code.toUpperCase(), operator: op._id })
  if (!booking) throw new AppError(404, 'Booking not found.')
  if (booking.status !== 'returned') {
    throw new AppError(409, 'Damage claims can only be submitted on returned bookings.')
  }
  const files = await assertOwnedFiles(userId, input.photoIds, 'damage_photo')
  booking.claims.push({
    id: crypto.randomUUID(),
    description: input.description,
    amount: Math.round(input.amount),
    photoIds: files.map((f) => f._id),
    status: 'submitted',
    createdAt: new Date(),
  })
  booking.status = 'disputed'
  booking.history.push({ status: 'disputed', by: 'operator', note: input.description, at: new Date() })
  await booking.save()
  await notifyAdmins({
    kind: 'rental',
    title: 'New rental damage claim',
    body: `Booking ${booking.code} has a damage claim of ₹${Math.round(input.amount)}.`,
    link: `/admin/rentals/bookings/${booking.code}`,
  })
  return serializeBooking(booking, 'operator')
}

export async function answerExtension(
  userId: string,
  code: string,
  extId: string,
  isApproved: boolean,
) {
  const op = await getActiveOperatorProfile(userId)
  const booking = await RentalBookingModel.findOne({ code: code.toUpperCase(), operator: op._id })
  if (!booking) throw new AppError(404, 'Booking not found.')
  const ext = booking.extensions.find((e) => e.id === extId)
  if (!ext) throw new AppError(404, 'Extension request not found.')
  if (ext.status !== 'requested') throw new AppError(409, 'Extension already answered.')

  if (isApproved) {
    const settings = await getRentalSettings()
    const blockedUntil = new Date(ext.endsAt.getTime() + settings.gapMinutes * 60_000)
    const overlap = await findOverlappingSlot(booking.vehicle, booking.endsAt, blockedUntil, {
      excludeBookingId: booking._id,
    })
    if (overlap) {
      throw new AppError(409, 'Vehicle is no longer free for that extension time.')
    }
    booking.endsAt = ext.endsAt
    booking.rentAmount += ext.amount
    await RentalCalendarSlotModel.updateMany(
      { booking: booking._id },
      { $set: { endsAt: ext.endsAt, blockedUntil } },
    )
    ext.status = 'approved'
  } else {
    ext.status = 'declined'
  }
  ext.answeredAt = new Date()
  await booking.save()
  return serializeBooking(booking, 'operator')
}

export async function getBookingFileUrl(userId: string, code: string, fileId: string) {
  const op = await getActiveOperatorProfile(userId)
  const booking = await RentalBookingModel.findOne({ code: code.toUpperCase(), operator: op._id })
  if (!booking) throw new AppError(404, 'Booking not found.')
  const file = await StoredFileModel.findOne({ _id: fileId, status: 'active' })
  if (!file) throw new AppError(404, 'File not found.')
  return createSignedDownloadUrl({
    publicId: file.publicId,
    resourceType: file.resourceType,
    format: file.format,
  })
}

export async function getFinanceSummary(userId: string) {
  const op = await getActiveOperatorProfile(userId)
  const [totalBookings, closed, heldAgg] = await Promise.all([
    RentalBookingModel.countDocuments({ operator: op._id }),
    RentalBookingModel.find({
      operator: op._id,
      status: 'closed',
    })
      .sort({ updatedAt: -1 })
      .limit(20)
      .select('code vehicleName rentAmount depositAmount depositRefundedAmount depositRetainedAmount commissionPercent updatedAt'),
    RentalBookingModel.aggregate<{ depositsHeld: number }>([
      {
        $match: {
          operator: op._id,
          status: { $in: ['confirmed', 'handed_over', 'overdue', 'returned', 'inspected', 'disputed'] },
        },
      },
      { $group: { _id: null, depositsHeld: { $sum: '$depositAmount' } } },
    ]),
  ])

  const grossRent = closed.reduce((sum, b) => sum + b.rentAmount, 0)
  const commission = closed.reduce(
    (sum, b) => sum + Math.round((b.rentAmount * b.commissionPercent) / 100),
    0,
  )
  const earnings = grossRent - commission
  const refunds = closed.reduce((sum, b) => sum + (b.depositRefundedAmount ?? 0), 0)
  const damageClaims = closed.reduce((sum, b) => sum + (b.depositRetainedAmount ?? 0), 0)
  const depositsHeld = heldAgg[0]?.depositsHeld ?? 0

  return {
    // Frontend OperatorFinance shape
    bookings: totalBookings,
    completed: op.completedBookings,
    earnings,
    pendingSettlement: 0,
    depositsHeld,
    refunds,
    damageClaims,
    transactions: closed.map((b) => ({
      id: `${b.code}-rent`,
      bookingId: b.code,
      kind: 'rent' as const,
      amount: b.rentAmount,
      status: 'paid' as const,
      createdAt: b.updatedAt.getTime(),
    })),
    // Legacy fields preserved
    grossRent,
    commission,
    netEarnings: earnings,
    completedCount: op.completedBookings,
    recent: closed.map((b) => ({
      code: b.code,
      vehicleName: b.vehicleName,
      rentAmount: b.rentAmount,
      depositAmount: b.depositAmount,
      closedAt: b.updatedAt.getTime(),
    })),
  }
}
