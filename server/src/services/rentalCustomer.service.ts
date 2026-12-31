import crypto from 'node:crypto'
import mongoose from 'mongoose'
import { ComplaintModel, type Complaint } from '../models/Complaint.js'
import { RentalBookingModel } from '../models/RentalBooking.js'
import { RentalCalendarSlotModel } from '../models/RentalCalendarSlot.js'
import { RentalCategoryModel } from '../models/RentalCategory.js'
import { RentalOperatorProfileModel } from '../models/RentalOperatorProfile.js'
import { RentalVehicleModel } from '../models/RentalVehicle.js'
import { RenterVerificationModel } from '../models/RenterVerification.js'
import { ServiceDocumentModel } from '../models/ServiceDocument.js'
import { ServiceReviewModel } from '../models/ServiceReview.js'
import { StoredFileModel } from '../models/StoredFile.js'
import { AppError } from '../utils/AppError.js'
import { assertOwnedFiles } from './assistanceConfig.service.js'
import { createSignedDownloadUrl } from './cloudinary.service.js'
import { notify, notifyAdmins } from './notification.service.js'
import {
  calculateRentalPrice,
  findOverlappingSlot,
  generateRentalCode,
  getRentalSettings,
  isMongoDuplicateKey,
  releaseBookingSlots,
  scheduleHoldExpiry,
  validateRentalWindow,
} from './rentalConfig.service.js'
import {
  loadPhotoRefs,
  serializeBookingFull as serializeBooking,
  serializeDocRequirements,
  serializePrice,
  serializeServiceDocument,
} from './rentalSerializers.js'

export async function listCategories() {
  const items = await RentalCategoryModel.find({ isActive: true }).sort({ name: 1 })
  return items.map((c) => ({
    key: c.key,
    name: c.name,
    description: c.description,
    seats: c.seats,
  }))
}

export async function searchVehicles(query: {
  pickup?: string
  startsAt?: number
  endsAt?: number
  passengers?: number
  category?: string
  maxPrice?: number
  transmission?: string
  hasAc?: boolean
  onlyAvailable?: boolean
  page: number
  limit: number
}) {
  const settings = await getRentalSettings()
  const hasDates = query.startsAt != null && query.endsAt != null
  let startsAt: Date | undefined
  let endsAt: Date | undefined
  let blockedUntil: Date | undefined

  if (hasDates) {
    startsAt = new Date(query.startsAt!)
    endsAt = new Date(query.endsAt!)
    validateRentalWindow(startsAt, endsAt, settings)
    blockedUntil = new Date(endsAt.getTime() + settings.gapMinutes * 60_000)
  }

  const filter: Record<string, unknown> = {
    status: 'approved',
    isCommercial: true,
    ...(settings.selfDriveEnabled ? {} : { hasChauffeur: true }),
  }
  if (query.category) filter.categoryKey = query.category
  if (query.passengers) filter.seats = { $gte: query.passengers }
  if (query.transmission) filter.transmission = query.transmission
  if (query.hasAc != null) filter.hasAc = query.hasAc

  const vehicles = await RentalVehicleModel.find(filter).sort({ ratingAverage: -1, createdAt: -1 })
  const operators = await RentalOperatorProfileModel.find({
    _id: { $in: vehicles.map((v) => v.operator) },
    verificationStatus: 'verified',
    isSuspended: false,
  })
  const opMap = new Map(operators.map((o) => [o.id, o]))

  const categories = await RentalCategoryModel.find()
  const catMap = new Map(categories.map((c) => [c.key, c.name]))

  const results = []
  for (const v of vehicles) {
    const op = opMap.get(v.operator.toString())
    if (!op) continue
    if (
      query.pickup &&
      !op.areas.some((a) => a.toLowerCase().includes(query.pickup!.toLowerCase()))
    ) {
      continue
    }

    let isAvailable = true
    let price: ReturnType<typeof calculateRentalPrice> | undefined
    if (startsAt && endsAt && blockedUntil) {
      const overlap = await findOverlappingSlot(v._id, startsAt, blockedUntil)
      isAvailable = !overlap
      if (v.rates) {
        price = calculateRentalPrice(v, startsAt, endsAt)
      }
    }
    if (query.onlyAvailable && !isAvailable) continue
    if (query.maxPrice != null && price && price.rentAmount > query.maxPrice) continue

    const startingPrice =
      !price && v.rates
        ? v.rates.daily != null
          ? { amount: Math.round(v.rates.daily), unit: 'day' as const }
          : v.rates.hourly != null
            ? { amount: Math.round(v.rates.hourly), unit: 'hour' as const }
            : v.rates.weekly != null
              ? { amount: Math.round(v.rates.weekly), unit: 'week' as const }
              : undefined
        : undefined

    results.push({
      id: v.id,
      name: v.name,
      category: { key: v.categoryKey, name: catMap.get(v.categoryKey) ?? v.categoryKey },
      seats: v.seats,
      luggage: v.luggage,
      hasAc: v.hasAc,
      transmission: v.transmission,
      hasChauffeur: Boolean(v.hasChauffeur),
      operator: {
        id: op.id,
        name: op.businessName ?? op.contactName,
        rating: op.ratingAverage,
        isVerified: true,
      },
      photos: await loadPhotoRefs(v.photoIds),
      photoIds: v.photoIds.map((id) => id.toString()),
      rating: v.ratingCount > 0 ? v.ratingAverage : undefined,
      isAvailable,
      price: price ? serializePrice('estimate', price.lines, price.rentAmount) : undefined,
      startingPrice,
    })
  }

  const total = results.length
  const startIdx = (query.page - 1) * query.limit
  return {
    items: results.slice(startIdx, startIdx + query.limit),
    total,
    page: query.page,
    limit: query.limit,
  }
}

export async function getVehicleDetails(
  vehicleId: string,
  query: { startsAt?: number; endsAt?: number },
) {
  const vehicle = await RentalVehicleModel.findOne({ _id: vehicleId, status: 'approved' })
  if (!vehicle) throw new AppError(404, 'Vehicle not found.')
  const op = await RentalOperatorProfileModel.findOne({
    _id: vehicle.operator,
    verificationStatus: 'verified',
    isSuspended: false,
  })
  if (!op) throw new AppError(404, 'Vehicle is currently unavailable.')

  const settings = await getRentalSettings()
  const category = await RentalCategoryModel.findOne({ key: vehicle.categoryKey })
  let price: ReturnType<typeof calculateRentalPrice> | undefined
  if (query.startsAt != null && query.endsAt != null) {
    const startsAt = new Date(query.startsAt)
    const endsAt = new Date(query.endsAt)
    validateRentalWindow(startsAt, endsAt, settings)
    price = calculateRentalPrice(vehicle, startsAt, endsAt)
  }

  return {
    id: vehicle.id,
    name: vehicle.name,
    description: vehicle.description,
    category: { key: vehicle.categoryKey, name: category?.name ?? vehicle.categoryKey },
    year: vehicle.year,
    seats: vehicle.seats,
    luggage: vehicle.luggage,
    hasAc: vehicle.hasAc,
    transmission: vehicle.transmission,
    fuel: vehicle.fuel,
    hasChauffeur: Boolean(vehicle.hasChauffeur),
    deposit: vehicle.rates?.deposit ?? 0,
    terms: {
      version: settings.termsVersion,
      includedKm: vehicle.rates?.includedKmPerDay ?? 250,
      includedHours: 24,
      extraKm: vehicle.rates?.extraKmRate ?? 12,
      extraHour: vehicle.rates?.extraHourRate ?? 150,
      fuelPolicy: vehicle.rates?.fuelPolicy ?? 'Excluded — billed as per actuals',
      tollPolicy: vehicle.rates?.tollPolicy ?? 'Tolls and parking paid by customer',
      cancellation: [`Free cancellation up to ${settings.freeCancelHours} hour(s) before pickup.`],
      rules: settings.termsRules,
    },
    operator: {
      id: op.id,
      name: op.businessName ?? op.contactName,
      rating: op.ratingAverage,
      isVerified: true,
      bookings: op.completedBookings,
      since: op.createdAt.getTime(),
      about: op.about,
    },
    photos: await loadPhotoRefs(vehicle.photoIds),
    photoIds: vehicle.photoIds.map((id) => id.toString()),
    rating: vehicle.ratingCount > 0 ? vehicle.ratingAverage : undefined,
    isAvailable: true,
    price: price ? serializePrice('estimate', price.lines, price.rentAmount) : undefined,
    reviews: [],
  }
}

export async function getQuote(input: {
  vehicleId: string
  startsAt: number
  endsAt: number
  withChauffeur?: boolean
}) {
  const settings = await getRentalSettings()
  if (input.withChauffeur === false && !settings.selfDriveEnabled) {
    throw new AppError(400, 'Self-drive rentals are not enabled. Chauffeur-driven only.')
  }
  const startsAt = new Date(input.startsAt)
  const endsAt = new Date(input.endsAt)
  validateRentalWindow(startsAt, endsAt, settings)

  const vehicle = await RentalVehicleModel.findOne({ _id: input.vehicleId, status: 'approved' })
  if (!vehicle) throw new AppError(404, 'Vehicle not found.')

  const blockedUntil = new Date(endsAt.getTime() + settings.gapMinutes * 60_000)
  const overlap = await findOverlappingSlot(vehicle._id, startsAt, blockedUntil)
  const calc = calculateRentalPrice(vehicle, startsAt, endsAt)

  return {
    id: crypto.randomUUID(),
    vehicleId: vehicle.id,
    isAvailable: !overlap,
    startsAt: startsAt.getTime(),
    endsAt: endsAt.getTime(),
    termsVersion: settings.termsVersion,
    expiresAt: Date.now() + settings.quoteTtlMinutes * 60_000,
    price: serializePrice('quote', calc.lines, calc.rentAmount),
    deposit: calc.depositAmount,
    notes: [],
    ...calc,
  }
}

export async function createBooking(
  userId: string,
  input: {
    requestId: string
    vehicleId: string
    pickup: { landmark: string; pin?: { lat: number; lng: number } }
    destination?: { landmark: string; pin?: { lat: number; lng: number } }
    startsAt: number
    endsAt: number
    passengers: number
    termsVersion: string
    withChauffeur?: boolean
  },
) {
  // Idempotent replay by (customer, requestId).
  const existing = await RentalBookingModel.findOne({ customer: userId, requestId: input.requestId })
  if (existing) {
    return serializeBooking(existing, 'customer')
  }

  const settings = await getRentalSettings()
  const withChauffeur = input.withChauffeur !== false
  if (!withChauffeur && !settings.selfDriveEnabled) {
    throw new AppError(400, 'Self-drive rentals are not permitted. Chauffeur-driven only.')
  }
  if (input.termsVersion !== settings.termsVersion) {
    throw new AppError(409, 'Rental terms have changed. Please refresh and review the new terms.')
  }

  const startsAt = new Date(input.startsAt)
  const endsAt = new Date(input.endsAt)
  validateRentalWindow(startsAt, endsAt, settings)

  if (!withChauffeur || settings.requiredRenterDocuments.length > 0) {
    const ver = await RenterVerificationModel.findOne({ user: userId })
    if (!ver || ver.status !== 'verified') {
      throw new AppError(
        403,
        !withChauffeur
          ? 'Verified renter identity and driving licence are required for self-drive bookings.'
          : 'Renter verification is required before booking.',
      )
    }
  }

  const vehicle = await RentalVehicleModel.findOne({ _id: input.vehicleId, status: 'approved' })
  if (!vehicle) throw new AppError(404, 'Vehicle not found.')
  if (input.passengers > vehicle.seats) {
    throw new AppError(400, `Maximum ${vehicle.seats} passengers allowed for this vehicle.`)
  }
  const op = await RentalOperatorProfileModel.findOne({
    _id: vehicle.operator,
    verificationStatus: 'verified',
    isSuspended: false,
  })
  if (!op) throw new AppError(404, 'Vehicle operator is currently unavailable.')

  const { rentAmount, depositAmount } = calculateRentalPrice(vehicle, startsAt, endsAt)
  const blockedUntil = new Date(endsAt.getTime() + settings.gapMinutes * 60_000)

  const session = await mongoose.startSession()
  let booking
  try {
    await session.withTransaction(async () => {
      // Touch the vehicle document so concurrent transactions on the same vehicle serialize cleanly.
      await RentalVehicleModel.updateOne(
        { _id: vehicle._id },
        { $inc: { calendarVersion: 1 } },
        { session },
      )
      const overlap = await findOverlappingSlot(vehicle._id, startsAt, blockedUntil, { session })
      if (overlap) {
        throw new AppError(409, 'This vehicle was just booked or blocked for the selected dates.')
      }

      const [created] = await RentalBookingModel.create(
        [
          {
            code: generateRentalCode(),
            requestId: input.requestId,
            customer: userId,
            operator: op._id,
            operatorUser: op.user,
            vehicle: vehicle._id,
            vehicleName: vehicle.name,
            categoryKey: vehicle.categoryKey,
            pickup: input.pickup,
            destination: input.destination,
            startsAt,
            endsAt,
            passengers: input.passengers,
            rentAmount,
            depositAmount,
            commissionPercent: settings.commissionPercent,
            termsVersion: settings.termsVersion,
            cancellationFeePercent: settings.cancellationFeePercent,
            freeCancelHours: settings.freeCancelHours,
            status: rentAmount + depositAmount > 0 ? 'pending_approval' : 'pending_approval',
            holdExpiresAt: new Date(Date.now() + settings.paymentMinutes * 60_000),
            withChauffeur,
            history: [{ status: 'pending_approval', by: 'customer', at: new Date() }],
          },
        ],
        { session },
      )
      if (!created) throw new AppError(500, 'Could not create booking.')
      booking = created

      await RentalCalendarSlotModel.create(
        [
          {
            vehicle: vehicle._id,
            operator: op._id,
            booking: created._id,
            kind: 'hold',
            startsAt,
            endsAt,
            blockedUntil,
          },
        ],
        { session },
      )
    })
  } catch (err) {
    if (isMongoDuplicateKey(err)) {
      const replay = await RentalBookingModel.findOne({ customer: userId, requestId: input.requestId })
      if (replay) return serializeBooking(replay, 'customer')
    }
    throw err
  } finally {
    await session.endSession()
  }

  const saved = booking!
  if (saved.status === 'pending_payment' && saved.holdExpiresAt) {
    await scheduleHoldExpiry(saved.id, saved.holdExpiresAt)
  }

  await notify([
    {
      user: op.user,
      kind: 'rental',
      title: 'New rental booking request',
      body: `Booking ${saved.code} for ${vehicle.name} awaits your approval.`,
      link: `/rental/operator/bookings/${saved.code}`,
    },
  ])
  return serializeBooking(saved, 'customer')
}

export async function listCustomerBookings(
  userId: string,
  page: number,
  limit: number,
  group?: string,
) {
  const filter: Record<string, unknown> = { customer: userId }
  if (group === 'upcoming') filter.status = { $in: ['pending_payment', 'pending_approval', 'confirmed'] }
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
    items: await Promise.all(items.map((b) => serializeBooking(b, 'customer'))),
    total,
    page,
    limit,
  }
}

export async function getCustomerBooking(userId: string, code: string) {
  const booking = await RentalBookingModel.findOne({
    code: code.toUpperCase(),
    customer: userId,
  })
  if (!booking) throw new AppError(404, 'Booking not found.')
  return serializeBooking(booking, 'customer')
}

export async function startPayment() {
  throw new AppError(
    503,
    'Online payments are awaiting Stage C Razorpay & regulatory sign-off.',
  )
}

export async function cancelBooking(userId: string, code: string, reason?: string) {
  const booking = await RentalBookingModel.findOne({
    code: code.toUpperCase(),
    customer: userId,
  })
  if (!booking) throw new AppError(404, 'Booking not found.')
  if (!['pending_payment', 'pending_approval', 'confirmed'].includes(booking.status)) {
    throw new AppError(409, 'Booking can no longer be cancelled after handover.')
  }

  const hoursUntilStart = (booking.startsAt.getTime() - Date.now()) / 3_600_000
  const fee =
    booking.status === 'confirmed' && hoursUntilStart < booking.freeCancelHours
      ? Math.round((booking.rentAmount * booking.cancellationFeePercent) / 100)
      : 0

  booking.status = 'cancelled'
  booking.cancelledBy = 'customer'
  booking.cancellationFee = fee
  booking.cancellationReason = reason
  booking.history.push({ status: 'cancelled', by: 'customer', note: reason, at: new Date() })
  await booking.save()
  await releaseBookingSlots(booking._id)

  await notify([
    {
      user: booking.operatorUser,
      kind: 'rental',
      title: 'Rental booking cancelled',
      body: `Booking ${booking.code} was cancelled by the customer.`,
      link: `/rental/operator/bookings/${booking.code}`,
    },
  ])
  return serializeBooking(booking, 'customer')
}

export async function checkExtension(userId: string, code: string, newEndsAtMs: number) {
  const booking = await RentalBookingModel.findOne({
    code: code.toUpperCase(),
    customer: userId,
  })
  if (!booking) throw new AppError(404, 'Booking not found.')
  if (!['confirmed', 'handed_over', 'overdue'].includes(booking.status)) {
    throw new AppError(409, 'Extensions are not allowed in the current booking state.')
  }
  const newEndsAt = new Date(newEndsAtMs)
  if (newEndsAt.getTime() <= booking.endsAt.getTime()) {
    throw new AppError(400, 'New return time must be later than the current return time.')
  }

  const settings = await getRentalSettings()
  const blockedUntil = new Date(newEndsAt.getTime() + settings.gapMinutes * 60_000)
  const overlap = await findOverlappingSlot(booking.vehicle, booking.endsAt, blockedUntil, {
    excludeBookingId: booking._id,
  })
  const vehicle = await RentalVehicleModel.findById(booking.vehicle)
  const amount = vehicle
    ? calculateRentalPrice(vehicle, booking.endsAt, newEndsAt).rentAmount
    : 0
  return { isAvailable: !overlap, endsAt: newEndsAt.getTime(), amount }
}

export async function requestExtension(userId: string, code: string, newEndsAtMs: number) {
  const booking = await RentalBookingModel.findOne({
    code: code.toUpperCase(),
    customer: userId,
  })
  if (!booking) throw new AppError(404, 'Booking not found.')
  if (booking.extensions.some((e) => e.status === 'requested')) {
    throw new AppError(409, 'An extension request is already pending.')
  }
  const check = await checkExtension(userId, code, newEndsAtMs)
  if (!check.isAvailable) {
    throw new AppError(409, 'Vehicle is not available for the requested extension time.')
  }

  booking.extensions.push({
    id: crypto.randomUUID(),
    endsAt: new Date(newEndsAtMs),
    amount: check.amount,
    status: 'requested',
    createdAt: new Date(),
  })
  await booking.save()
  await notify([
    {
      user: booking.operatorUser,
      kind: 'rental',
      title: 'Extension requested',
      body: `Customer asked to extend booking ${booking.code}.`,
      link: `/rental/operator/bookings/${booking.code}`,
    },
  ])
  return serializeBooking(booking, 'customer')
}

export async function answerCondition(
  userId: string,
  code: string,
  stage: 'pickup' | 'return',
  input: { isAgreed: boolean; comment?: string },
) {
  const booking = await RentalBookingModel.findOne({
    code: code.toUpperCase(),
    customer: userId,
  })
  if (!booking) throw new AppError(404, 'Booking not found.')
  const report = booking.conditionReports.find((c) => c.stage === stage)
  if (!report) throw new AppError(404, 'Condition report not found.')
  if (report.isAgreed != null) throw new AppError(409, 'Condition report already answered.')
  if (!input.isAgreed && !input.comment) {
    throw new AppError(400, 'Please add a comment explaining your objection.')
  }
  report.isAgreed = input.isAgreed
  report.customerComment = input.comment
  report.answeredAt = new Date()
  await booking.save()
  return serializeBooking(booking, 'customer')
}

export async function answerClaim(
  userId: string,
  code: string,
  claimId: string,
  input: { isAccepted: boolean; response?: string },
) {
  const booking = await RentalBookingModel.findOne({
    code: code.toUpperCase(),
    customer: userId,
  })
  if (!booking) throw new AppError(404, 'Booking not found.')
  const claim = booking.claims.find((c) => c.id === claimId)
  if (!claim) throw new AppError(404, 'Damage claim not found.')
  if (claim.status !== 'submitted') throw new AppError(409, 'Claim has already been answered.')
  if (!input.isAccepted && !input.response) {
    throw new AppError(400, 'Please explain why you are contesting this claim.')
  }
  claim.status = input.isAccepted ? 'accepted' : 'contested'
  claim.customerResponse = input.response
  claim.answeredAt = new Date()
  await booking.save()
  return serializeBooking(booking, 'customer')
}

export async function reviewOperator(
  userId: string,
  code: string,
  input: { rating: number; comment?: string },
) {
  const booking = await RentalBookingModel.findOne({
    code: code.toUpperCase(),
    customer: userId,
  })
  if (!booking) throw new AppError(404, 'Booking not found.')
  if (booking.status !== 'closed') throw new AppError(409, 'You can rate only closed bookings.')
  if (booking.operatorRating != null) throw new AppError(409, 'Operator already rated.')

  booking.operatorRating = input.rating
  await booking.save()
  await ServiceReviewModel.create({
    service: 'rental',
    bookingId: booking._id,
    bookingCode: booking.code,
    author: booking.customer,
    subject: booking.operatorUser,
    rating: input.rating,
    comment: input.comment ?? '',
  })
  const stats = await ServiceReviewModel.aggregate<{ avg: number; count: number }>([
    { $match: { service: 'rental', subject: booking.operatorUser } },
    { $group: { _id: null, avg: { $avg: '$rating' }, count: { $sum: 1 } } },
  ])
  if (stats[0]) {
    await RentalOperatorProfileModel.updateOne(
      { _id: booking.operator },
      { $set: { ratingAverage: Math.round(stats[0].avg * 10) / 10, ratingCount: stats[0].count } },
    )
  }
  return serializeBooking(booking, 'customer')
}

export async function reviewVehicle(
  userId: string,
  code: string,
  input: { rating: number },
) {
  const booking = await RentalBookingModel.findOne({
    code: code.toUpperCase(),
    customer: userId,
  })
  if (!booking) throw new AppError(404, 'Booking not found.')
  if (booking.status !== 'closed') throw new AppError(409, 'You can rate only closed bookings.')
  if (booking.vehicleRating != null) throw new AppError(409, 'Vehicle already rated.')
  booking.vehicleRating = input.rating
  await booking.save()

  const vehicle = await RentalVehicleModel.findById(booking.vehicle)
  if (vehicle) {
    const newCount = vehicle.ratingCount + 1
    vehicle.ratingAverage =
      Math.round(((vehicle.ratingAverage * vehicle.ratingCount + input.rating) / newCount) * 10) / 10
    vehicle.ratingCount = newCount
    await vehicle.save()
  }
  return serializeBooking(booking, 'customer')
}

export async function createComplaint(
  userId: string,
  code: string,
  input: { category: Complaint['category']; description: string },
) {
  const booking = await RentalBookingModel.findOne({ code: code.toUpperCase(), customer: userId })
  if (!booking) throw new AppError(404, 'Booking not found.')
  try {
    const complaint = await ComplaintModel.create({
      reporter: userId,
      against: booking.operatorUser,
      rentalBooking: booking._id,
      category: input.category,
      description: input.description,
    })
    await notifyAdmins({
      kind: 'rental',
      title: 'New rental complaint',
      body: `A complaint was filed on booking ${booking.code}.`,
      link: '/admin/rentals/complaints',
    })
    return complaint
  } catch (err) {
    if (isMongoDuplicateKey(err)) {
      throw new AppError(409, 'You already have an open complaint for this booking.')
    }
    throw err
  }
}

export async function getBookingFileUrl(userId: string, code: string, fileId: string) {
  const booking = await RentalBookingModel.findOne({ code: code.toUpperCase(), customer: userId })
  if (!booking) throw new AppError(404, 'Booking not found.')
  const file = await StoredFileModel.findOne({ _id: fileId, status: 'active' })
  if (!file) throw new AppError(404, 'File not found.')
  return createSignedDownloadUrl({
    publicId: file.publicId,
    resourceType: file.resourceType,
    format: file.format,
  })
}

export async function getRenterVerification(userId: string) {
  const settings = await getRentalSettings()
  const [ver, docs] = await Promise.all([
    RenterVerificationModel.findOne({ user: userId }),
    ServiceDocumentModel.find({ service: 'rental', owner: userId, vehicle: { $exists: false } }),
  ])
  return {
    status: ver?.status ?? 'unverified',
    identity: ver?.identity ?? {},
    identityFields: settings.renterIdentityFields,
    requirements: serializeDocRequirements(settings.requiredRenterDocuments),
    documents: docs.map(serializeServiceDocument),
    rejectionReason: ver?.rejectionReason,
  }
}

export async function saveRenterIdentity(userId: string, identity: Record<string, string>) {
  const existing = await RenterVerificationModel.findOne({ user: userId })
  if (existing?.status === 'verified') {
    throw new AppError(409, 'Your renter identity is already verified.')
  }
  await RenterVerificationModel.findOneAndUpdate(
    { user: userId },
    { $set: { identity } },
    { upsert: true },
  )
  return getRenterVerification(userId)
}

export async function uploadRenterDocument(
  userId: string,
  input: { kind: string; fileId: string; expiresOn?: string },
) {
  if (input.expiresOn && input.expiresOn < new Date().toISOString().slice(0, 10)) {
    throw new AppError(400, 'Document expiry date cannot be in the past.')
  }
  const [file] = await assertOwnedFiles(userId, [input.fileId], 'renter_identity')
  if (!file) throw new AppError(400, 'Uploaded file is missing or invalid.')
  await ServiceDocumentModel.deleteMany({
    service: 'rental',
    owner: userId,
    vehicle: { $exists: false },
    kind: input.kind,
  })
  const doc = await ServiceDocumentModel.create({
    service: 'rental',
    owner: userId,
    provider: userId,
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

export async function submitRenterVerification(userId: string) {
  const ver = await RenterVerificationModel.findOneAndUpdate(
    { user: userId },
    { $set: { status: 'pending', submittedAt: new Date(), rejectionReason: undefined } },
    { upsert: true, returnDocument: 'after' },
  )
  await notifyAdmins({
    kind: 'rental',
    title: 'Renter verification awaiting review',
    body: 'A customer submitted renter verification documents.',
    link: `/admin/rentals/renters/${ver.id}`,
  })
  return getRenterVerification(userId)
}

export async function getRenterDocUrl(userId: string, docId: string) {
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
