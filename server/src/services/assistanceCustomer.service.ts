import { AssistanceProviderProfileModel } from '../models/AssistanceProviderProfile.js'
import {
  AssistanceRequestModel,
  OPEN_ASSISTANCE_STATUSES,
  type AssistanceRequestDocument,
} from '../models/AssistanceRequest.js'
import {
  BLOCKED_ASSISTANCE_SERVICES,
  AssistanceServiceTypeModel,
  type VehicleKind,
} from '../models/AssistanceServiceType.js'
import { ComplaintModel, type Complaint } from '../models/Complaint.js'
import { CustomerVehicleModel } from '../models/CustomerVehicle.js'
import { ServiceReviewModel } from '../models/ServiceReview.js'
import { StoredFileModel } from '../models/StoredFile.js'
import { createSignedDownloadUrl } from './cloudinary.service.js'
import {
  assertOwnedFiles,
  computeCancellationFee,
  ensureCoverageOpen,
  generateAssistanceCode,
  getAssistanceSettings,
  haversineKm,
  serializeCustomerRequest,
  sumPriceLines,
} from './assistanceConfig.service.js'
import { dispatchWave, withdrawOpenOffers } from './assistanceDispatch.service.js'
import { notify } from './notification.service.js'
import { AppError as HttpError } from '../utils/AppError.js'

function isMongoDuplicateKey(err: unknown): boolean {
  return (
    typeof err === 'object' &&
    err !== null &&
    'code' in err &&
    (err as { code?: number }).code === 11000
  )
}

async function computeAvailability(
  serviceKey: string,
  pin?: { lat: number; lng: number },
): Promise<'available' | 'limited' | 'unavailable' | 'unknown'> {
  if (!pin) return 'unknown'
  const providers = await AssistanceProviderProfileModel.find({
    verificationStatus: 'verified',
    isSuspended: false,
    isOnline: true,
    skills: { $elemMatch: { key: serviceKey, status: 'verified' } },
  }).select('base.pin lastLocation radiusKm')

  let nearby = 0
  for (const p of providers) {
    const origin =
      p.lastLocation?.lat != null && p.lastLocation?.lng != null
        ? { lat: p.lastLocation.lat, lng: p.lastLocation.lng }
        : p.base.pin
    if (haversineKm(origin, pin) <= p.radiusKm) nearby += 1
  }
  if (nearby === 0) return 'unavailable'
  if (nearby === 1) return 'limited'
  return 'available'
}

export async function listServices(query: { lat?: number; lng?: number }) {
  const services = await AssistanceServiceTypeModel.find({
    isActive: true,
    key: { $nin: [...BLOCKED_ASSISTANCE_SERVICES] },
  }).sort({ name: 1 })

  const pin =
    query.lat != null && query.lng != null ? { lat: query.lat, lng: query.lng } : undefined

  return Promise.all(
    services.map(async (s) => ({
      key: s.key,
      name: s.name,
      description: s.description,
      vehicleKinds: s.vehicleKinds,
      needsDestination: s.needsDestination,
      availability: await computeAvailability(s.key, pin),
      callOutCharge: s.callOutCharge,
    })),
  )
}

export async function listCustomerVehicles(userId: string) {
  const items = await CustomerVehicleModel.find({ owner: userId }).sort({ createdAt: -1 })
  return items.map((v) => ({
    id: v.id,
    kind: v.kind,
    model: v.model,
    registration: v.registration,
    colour: v.colour,
  }))
}

export async function createCustomerVehicle(
  userId: string,
  input: { kind: VehicleKind; model: string; registration: string; colour?: string },
) {
  try {
    const vehicle = await CustomerVehicleModel.create({
      owner: userId,
      kind: input.kind,
      model: input.model,
      registration: input.registration.toUpperCase(),
      colour: input.colour,
    })
    return {
      id: vehicle.id,
      kind: vehicle.kind,
      model: vehicle.model,
      registration: vehicle.registration,
      colour: vehicle.colour,
    }
  } catch (err) {
    if (isMongoDuplicateKey(err)) {
      throw new HttpError(409, 'This vehicle registration is already saved.')
    }
    throw err
  }
}

export async function deleteCustomerVehicle(userId: string, vehicleId: string): Promise<void> {
  const vehicle = await CustomerVehicleModel.findOne({ _id: vehicleId, owner: userId })
  if (!vehicle) throw new HttpError(404, 'Vehicle not found.')

  const openCount = await AssistanceRequestModel.countDocuments({
    customer: userId,
    'vehicle.sourceId': vehicle._id,
    status: { $in: OPEN_ASSISTANCE_STATUSES },
  })
  if (openCount > 0) {
    throw new HttpError(409, 'This vehicle is currently used by an open assistance request.')
  }
  await vehicle.deleteOne()
}

export async function estimateRequest(
  userId: string,
  input: {
    service: string
    vehicleId: string
    location: { landmark: string; pin?: { lat: number; lng: number } }
    destination?: { landmark: string; pin?: { lat: number; lng: number } }
  },
) {
  if (BLOCKED_ASSISTANCE_SERVICES.has(input.service)) {
    throw new HttpError(400, 'This service is not currently available.')
  }
  const service = await AssistanceServiceTypeModel.findOne({ key: input.service, isActive: true })
  if (!service) throw new HttpError(400, 'Selected assistance service is not available.')

  const vehicle = await CustomerVehicleModel.findOne({ _id: input.vehicleId, owner: userId })
  if (!vehicle) throw new HttpError(404, 'Vehicle not found.')
  if (!service.vehicleKinds.includes(vehicle.kind)) {
    throw new HttpError(400, 'This service is not available for the selected vehicle type.')
  }
  if (service.needsDestination && !input.destination) {
    throw new HttpError(400, 'Destination is required for this service.')
  }

  let distanceKm: number | undefined
  if (input.location.pin && input.destination?.pin) {
    distanceKm = Math.round(haversineKm(input.location.pin, input.destination.pin) * 10) / 10
  }

  if (service.callOutCharge == null) {
    return {
      service: service.key,
      distanceKm,
      distanceKind: distanceKm != null ? 'straight_line' : undefined,
      price: undefined,
    }
  }

  const lines = [{ label: `${service.name} call-out`, amount: Math.round(service.callOutCharge) }]
  if (service.perKmRate && distanceKm != null && distanceKm > 0) {
    lines.push({
      label: `Distance (${distanceKm} km)`,
      amount: Math.round(distanceKm * service.perKmRate),
    })
  }
  return {
    service: service.key,
    distanceKm,
    distanceKind: distanceKm != null ? 'straight_line' : undefined,
    price: {
      state: 'estimated' as const,
      lines,
      total: sumPriceLines(lines),
    },
  }
}

export async function createRequest(
  userId: string,
  input: {
    service: string
    vehicleId: string
    location: { landmark: string; area?: string; pin?: { lat: number; lng: number }; accuracyM?: number }
    destination?: { landmark: string; area?: string; pin?: { lat: number; lng: number }; accuracyM?: number }
    isSafe: boolean
    isEmergency?: boolean
    description: string
    photoIds: string[]
    contact: { name: string; phone: string; alternatePhone?: string }
  },
) {
  if (BLOCKED_ASSISTANCE_SERVICES.has(input.service)) {
    throw new HttpError(400, 'This service is not currently available.')
  }
  const minLandmark = input.location.pin ? 3 : 8
  if (input.location.landmark.trim().length < minLandmark) {
    throw new HttpError(
      400,
      input.location.pin
        ? 'Please describe your location in at least 3 characters.'
        : 'Please provide a detailed location description (at least 8 characters) when no map pin is set.',
    )
  }

  const service = await AssistanceServiceTypeModel.findOne({ key: input.service, isActive: true })
  if (!service) throw new HttpError(400, 'Selected assistance service is not available.')

  const vehicle = await CustomerVehicleModel.findOne({ _id: input.vehicleId, owner: userId })
  if (!vehicle) throw new HttpError(404, 'Vehicle not found.')
  if (!service.vehicleKinds.includes(vehicle.kind)) {
    throw new HttpError(400, 'This service is not available for the selected vehicle type.')
  }
  if (service.needsDestination && !input.destination) {
    throw new HttpError(400, 'Destination is required for this service.')
  }

  await ensureCoverageOpen(input.location.area)
  const files = await assertOwnedFiles(userId, input.photoIds, 'assistance_photo')
  const settings = await getAssistanceSettings()

  const existingOpen = await AssistanceRequestModel.exists({
    customer: userId,
    status: { $in: OPEN_ASSISTANCE_STATUSES },
  })
  if (existingOpen) {
    throw new HttpError(409, 'You already have an open assistance request.')
  }

  const priceLines =
    service.callOutCharge != null
      ? [{ label: `${service.name} call-out`, amount: Math.round(service.callOutCharge) }]
      : []
  let priceTotal: number | undefined
  if (service.callOutCharge != null) {
    if (service.perKmRate && input.location.pin && input.destination?.pin) {
      const km = Math.round(haversineKm(input.location.pin, input.destination.pin) * 10) / 10
      if (km > 0) priceLines.push({ label: `Distance (${km} km)`, amount: Math.round(km * service.perKmRate) })
    }
    priceTotal = sumPriceLines(priceLines)
  }

  let doc: AssistanceRequestDocument
  try {
    doc = await AssistanceRequestModel.create({
      code: generateAssistanceCode(),
      customer: userId,
      serviceKey: service.key,
      serviceName: service.name,
      requiresTow: service.requiresTow,
      isEmergency: Boolean(input.isEmergency || !input.isSafe),
      isSafe: input.isSafe,
      vehicle: {
        sourceId: vehicle._id,
        kind: vehicle.kind,
        model: vehicle.model,
        registration: vehicle.registration,
        colour: vehicle.colour,
      },
      location: input.location,
      destination: input.destination,
      description: input.description,
      photoIds: files.map((f) => f._id),
      contact: input.contact,
      status: 'searching',
      priceState: priceTotal != null ? 'estimated' : 'none',
      priceLines,
      priceTotal,
      wave: 1,
      currentRadiusKm: settings.startRadiusKm,
      history: [{ status: 'searching', by: 'customer', at: new Date() }],
    })
  } catch (err) {
    if (isMongoDuplicateKey(err)) {
      throw new HttpError(409, 'You already have an open assistance request.')
    }
    throw err
  }

  await dispatchWave(doc._id)
  const fresh = await AssistanceRequestModel.findById(doc._id)
  return serializeCustomerRequest(fresh ?? doc, null, settings)
}

export async function listCustomerRequests(
  userId: string,
  page: number,
  limit: number,
) {
  const filter = { customer: userId }
  const [items, total, settings] = await Promise.all([
    AssistanceRequestModel.find(filter)
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit),
    AssistanceRequestModel.countDocuments(filter),
    getAssistanceSettings(),
  ])
  return {
    items: items.map((r) => serializeCustomerRequest(r, null, settings)),
    total,
    page,
    limit,
  }
}

export async function getCustomerRequest(userId: string, code: string) {
  const req = await AssistanceRequestModel.findOne({
    code: code.toUpperCase(),
    customer: userId,
  })
  if (!req) throw new HttpError(404, 'Assistance request not found.')

  const [provider, settings] = await Promise.all([
    req.provider ? AssistanceProviderProfileModel.findById(req.provider) : null,
    getAssistanceSettings(),
  ])
  return serializeCustomerRequest(req, provider, settings)
}

export async function cancelCustomerRequest(
  userId: string,
  code: string,
  reason?: string,
) {
  const req = await AssistanceRequestModel.findOne({ code: code.toUpperCase(), customer: userId })
  if (!req) throw new HttpError(404, 'Assistance request not found.')

  const settings = await getAssistanceSettings()
  const { allowed, feeRs } = computeCancellationFee(req, settings)
  if (!allowed) {
    throw new HttpError(409, 'This request can no longer be cancelled.')
  }

  const updated = await AssistanceRequestModel.findOneAndUpdate(
    { _id: req._id, status: req.status },
    {
      $set: {
        status: 'cancelled',
        cancelledBy: 'customer',
        cancellationFeeRs: feeRs,
        cancellationReason: reason,
      },
      $push: {
        history: { status: 'cancelled', by: 'customer', note: reason, at: new Date() },
      },
    },
    { returnDocument: 'after' },
  )
  if (!updated) throw new HttpError(409, 'Request state changed. Please refresh.')

  await withdrawOpenOffers(updated._id)
  if (updated.providerUser) {
    await notify([
      {
        user: updated.providerUser,
        kind: 'assistance',
        title: 'Assistance request cancelled',
        body: `Request ${updated.code} was cancelled by the customer.`,
        link: `/provider/assistance/jobs/${updated.code}`,
      },
    ])
  }
  return serializeCustomerRequest(updated, null, settings)
}

export async function escalateCustomerRequest(userId: string, code: string) {
  const updated = await AssistanceRequestModel.findOneAndUpdate(
    { code: code.toUpperCase(), customer: userId, status: 'searching' },
    {
      $set: { status: 'needs_operator' },
      $push: {
        history: {
          status: 'needs_operator',
          by: 'customer',
          note: 'Customer requested manual operator assistance.',
          at: new Date(),
        },
      },
    },
    { returnDocument: 'after' },
  )
  if (!updated) {
    const exists = await AssistanceRequestModel.exists({ code: code.toUpperCase(), customer: userId })
    if (!exists) throw new HttpError(404, 'Assistance request not found.')
    throw new HttpError(409, 'Only searching requests can be escalated.')
  }
  return serializeCustomerRequest(updated, null, await getAssistanceSettings())
}

export async function answerQuote(
  userId: string,
  code: string,
  quoteId: string,
  isAccepted: boolean,
) {
  const req = await AssistanceRequestModel.findOne({ code: code.toUpperCase(), customer: userId })
  if (!req) throw new HttpError(404, 'Assistance request not found.')

  const quote = req.quotes.find((q) => q.id === quoteId)
  if (!quote) throw new HttpError(404, 'Quote not found.')
  if (quote.status !== 'pending') throw new HttpError(409, 'This quote has already been answered.')
  if (quote.expiresAt.getTime() < Date.now()) {
    quote.status = 'expired'
    await req.save()
    throw new HttpError(409, 'This quote has expired.')
  }

  quote.status = isAccepted ? 'accepted' : 'declined'
  quote.answeredAt = new Date()

  if (isAccepted) {
    req.priceState = 'agreed'
    req.priceLines = quote.lines
    req.priceTotal = quote.total
    req.history.push({ status: req.status, by: 'customer', note: 'Accepted quote.', at: new Date() })
  } else {
    const providerId = req.provider
    if (providerId) req.excludedProviders.push(providerId)
    req.provider = undefined
    req.providerUser = undefined
    req.status = 'searching'
    req.priceState = 'none'
    req.history.push({
      status: 'searching',
      by: 'customer',
      note: 'Declined quote; searching for another provider.',
      at: new Date(),
    })
  }
  await req.save()

  if (isAccepted && req.providerUser) {
    await notify([
      {
        user: req.providerUser,
        kind: 'assistance',
        title: 'Quote accepted',
        body: `Customer accepted your quote for ${req.code}.`,
        link: `/provider/assistance/jobs/${req.code}`,
      },
    ])
  } else if (!isAccepted) {
    await dispatchWave(req._id)
  }

  const provider = req.provider ? await AssistanceProviderProfileModel.findById(req.provider) : null
  return serializeCustomerRequest(req, provider, await getAssistanceSettings())
}

export async function answerExtra(
  userId: string,
  code: string,
  extraId: string,
  isApproved: boolean,
) {
  const req = await AssistanceRequestModel.findOne({ code: code.toUpperCase(), customer: userId })
  if (!req) throw new HttpError(404, 'Assistance request not found.')

  const extra = req.extras.find((e) => e.id === extraId)
  if (!extra) throw new HttpError(404, 'Extra charge not found.')
  if (extra.status !== 'waiting') {
    throw new HttpError(409, 'This extra charge has already been answered.')
  }

  extra.status = isApproved ? 'approved' : 'declined'
  extra.answeredAt = new Date()
  if (isApproved) {
    req.priceLines.push(...extra.lines)
    req.priceTotal = sumPriceLines(req.priceLines)
    req.history.push({
      status: req.status,
      by: 'customer',
      note: `Approved extra charge: ₹${extra.total}`,
      at: new Date(),
    })
  } else {
    req.history.push({
      status: req.status,
      by: 'customer',
      note: `Declined extra charge: ₹${extra.total}`,
      at: new Date(),
    })
  }
  await req.save()

  if (req.providerUser) {
    await notify([
      {
        user: req.providerUser,
        kind: 'assistance',
        title: isApproved ? 'Extra charge approved' : 'Extra charge declined',
        body: `Customer ${isApproved ? 'approved' : 'declined'} ₹${extra.total} for ${req.code}.`,
        link: `/provider/assistance/jobs/${req.code}`,
      },
    ])
  }

  const provider = req.provider ? await AssistanceProviderProfileModel.findById(req.provider) : null
  return serializeCustomerRequest(req, provider, await getAssistanceSettings())
}

export async function confirmCompletion(userId: string, code: string) {
  const updated = await AssistanceRequestModel.findOneAndUpdate(
    { code: code.toUpperCase(), customer: userId, status: 'completed' },
    {
      $set: { status: 'closed', priceState: 'final', closedAt: new Date() },
      $push: { history: { status: 'closed', by: 'customer', at: new Date() } },
    },
    { returnDocument: 'after' },
  )
  if (!updated) {
    const exists = await AssistanceRequestModel.exists({ code: code.toUpperCase(), customer: userId })
    if (!exists) throw new HttpError(404, 'Assistance request not found.')
    throw new HttpError(409, 'Request can only be confirmed after completion.')
  }

  if (updated.provider) {
    await AssistanceProviderProfileModel.updateOne(
      { _id: updated.provider },
      { $inc: { completedJobs: 1 } },
    )
  }
  if (updated.providerUser) {
    await notify([
      {
        user: updated.providerUser,
        kind: 'assistance',
        title: 'Work confirmed',
        body: `Customer confirmed completion of ${updated.code}.`,
        link: `/provider/assistance/jobs/${updated.code}`,
      },
    ])
  }

  return serializeCustomerRequest(updated, null, await getAssistanceSettings())
}

export async function reviewRequest(
  userId: string,
  code: string,
  input: { rating: number; comment?: string },
) {
  const req = await AssistanceRequestModel.findOne({ code: code.toUpperCase(), customer: userId })
  if (!req) throw new HttpError(404, 'Assistance request not found.')
  if (req.status !== 'closed') throw new HttpError(409, 'You can rate only closed requests.')
  if (req.rating != null) throw new HttpError(409, 'You have already rated this request.')
  if (!req.providerUser || !req.provider) throw new HttpError(400, 'No provider to review.')

  req.rating = input.rating
  req.reviewComment = input.comment
  await req.save()

  await ServiceReviewModel.create({
    service: 'assistance',
    bookingId: req._id,
    bookingCode: req.code,
    author: req.customer,
    subject: req.providerUser,
    rating: input.rating,
    comment: input.comment ?? '',
  })

  const stats = await ServiceReviewModel.aggregate<{ avg: number; count: number }>([
    { $match: { service: 'assistance', subject: req.providerUser } },
    { $group: { _id: null, avg: { $avg: '$rating' }, count: { $sum: 1 } } },
  ])
  if (stats[0]) {
    await AssistanceProviderProfileModel.updateOne(
      { _id: req.provider },
      {
        $set: {
          ratingAverage: Math.round(stats[0].avg * 10) / 10,
          ratingCount: stats[0].count,
        },
      },
    )
  }

  return serializeCustomerRequest(req, null, await getAssistanceSettings())
}

export async function createCustomerComplaint(
  userId: string,
  code: string,
  input: { category: Complaint['category']; description: string },
) {
  const req = await AssistanceRequestModel.findOne({ code: code.toUpperCase(), customer: userId })
  if (!req) throw new HttpError(404, 'Assistance request not found.')

  try {
    const complaint = await ComplaintModel.create({
      reporter: userId,
      against: req.providerUser,
      assistanceRequest: req._id,
      category: input.category,
      description: input.description,
    })
    return {
      id: complaint.id,
      category: complaint.category,
      description: complaint.description,
      status: complaint.status,
      createdAt: complaint.createdAt.getTime(),
    }
  } catch (err) {
    if (isMongoDuplicateKey(err)) {
      throw new HttpError(409, 'You already have an open complaint for this request.')
    }
    throw err
  }
}

export async function getCustomerRequestFileUrl(userId: string, code: string, fileId: string) {
  const req = await AssistanceRequestModel.findOne({ code: code.toUpperCase(), customer: userId })
  if (!req) throw new HttpError(404, 'Assistance request not found.')

  const allowedIds = new Set([
    ...req.photoIds.map((id) => id.toString()),
    ...req.beforePhotoIds.map((id) => id.toString()),
    ...req.afterPhotoIds.map((id) => id.toString()),
  ])
  if (!allowedIds.has(fileId)) throw new HttpError(404, 'File not found.')

  const file = await StoredFileModel.findOne({ _id: fileId, status: 'active' })
  if (!file) throw new HttpError(404, 'File not found.')

  return createSignedDownloadUrl({
    publicId: file.publicId,
    resourceType: file.resourceType,
    format: file.format,
  })
}
