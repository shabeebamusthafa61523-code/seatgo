import crypto from 'node:crypto'
import { AssistanceProviderProfileModel } from '../models/AssistanceProviderProfile.js'
import {
  ACTIVE_JOB_STATUSES,
  AssistanceRequestModel,
  type PriceLine,
} from '../models/AssistanceRequest.js'
import {
  BLOCKED_ASSISTANCE_SERVICES,
  AssistanceServiceTypeModel,
} from '../models/AssistanceServiceType.js'
import { AssistanceVehicleModel } from '../models/AssistanceVehicle.js'
import { ComplaintModel, type Complaint } from '../models/Complaint.js'
import { DispatchOfferModel } from '../models/DispatchOffer.js'
import { ServiceDocumentModel } from '../models/ServiceDocument.js'
import { ServiceReviewModel } from '../models/ServiceReview.js'
import { StoredFileModel } from '../models/StoredFile.js'
import { emitToUser } from '../sockets/index.js'
import { createSignedDownloadUrl } from './cloudinary.service.js'
import {
  assertOwnedFiles,
  generateStartCode,
  getActiveProviderProfile,
  getAssistanceSettings,
  serializeProviderJob,
  sumPriceLines,
} from './assistanceConfig.service.js'
import {
  dispatchWave,
  maybeAdvanceAfterDecline,
  withdrawOpenOffers,
} from './assistanceDispatch.service.js'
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

function serializeProviderProfile(p: NonNullable<Awaited<ReturnType<typeof getActiveProviderProfile>>>) {
  return {
    id: p.id,
    businessName: p.businessName,
    contactName: p.contactName,
    phone: p.phone,
    address: p.address,
    base: p.base,
    radiusKm: p.radiusKm,
    isAlwaysOpen: p.isAlwaysOpen,
    openFrom: p.openFrom,
    openTo: p.openTo,
    takesEmergencies: p.takesEmergencies,
    skills: p.skills,
    verificationStatus: p.verificationStatus,
    rejectionReason: p.rejectionReason,
    isSuspended: p.isSuspended,
    suspensionReason: p.suspensionReason,
    isOnline: p.isOnline,
    completedJobs: p.completedJobs,
    cancelledJobs: p.cancelledJobs,
    ratingAverage: p.ratingAverage,
    ratingCount: p.ratingCount,
    createdAt: p.createdAt.getTime(),
  }
}

export async function getOwnProfile(userId: string) {
  return serializeProviderProfile(await getActiveProviderProfile(userId))
}

export async function registerProvider(
  userId: string,
  input: {
    businessName?: string
    contactName: string
    phone: string
    address: string
    base: { landmark: string; area?: string; pin: { lat: number; lng: number } }
    radiusKm: number
    isAlwaysOpen: boolean
    openFrom?: string
    openTo?: string
    takesEmergencies?: boolean
  },
) {
  try {
    const profile = await AssistanceProviderProfileModel.create({
      user: userId,
      ...input,
      takesEmergencies: input.takesEmergencies ?? true,
      verificationStatus: 'unverified',
    })
    return serializeProviderProfile(profile)
  } catch (err) {
    if (isMongoDuplicateKey(err)) {
      throw new HttpError(409, 'You are already registered as an assistance provider.')
    }
    throw err
  }
}

export async function updateProvider(
  userId: string,
  input: {
    businessName?: string
    contactName: string
    phone: string
    address: string
    base: { landmark: string; area?: string; pin: { lat: number; lng: number } }
    radiusKm: number
    isAlwaysOpen: boolean
    openFrom?: string
    openTo?: string
    takesEmergencies?: boolean
  },
) {
  const profile = await getActiveProviderProfile(userId)
  const identityChanged =
    profile.contactName !== input.contactName || profile.address !== input.address
  Object.assign(profile, input)
  if (identityChanged && profile.verificationStatus === 'verified') {
    profile.verificationStatus = 'pending'
    profile.isOnline = false
  }
  await profile.save()
  return serializeProviderProfile(profile)
}

export async function listAvailableSkills() {
  const services = await AssistanceServiceTypeModel.find({
    key: { $nin: [...BLOCKED_ASSISTANCE_SERVICES] },
  }).sort({ name: 1 })
  return services.map((s) => ({ key: s.key, name: s.name }))
}

export async function updateProviderSkills(userId: string, skillKeys: string[]) {
  const profile = await getActiveProviderProfile(userId)
  const validServices = await AssistanceServiceTypeModel.find({
    key: { $in: skillKeys, $nin: [...BLOCKED_ASSISTANCE_SERVICES] },
  }).select('key')
  const validSet = new Set(validServices.map((s) => s.key))
  if (validSet.size !== new Set(skillKeys).size) {
    throw new HttpError(400, 'One or more selected skills are invalid.')
  }

  const removed = profile.skills
    .map((s) => s.key)
    .filter((k) => !validSet.has(k))
  if (removed.length > 0) {
    const activeWithRemoved = await AssistanceRequestModel.countDocuments({
      provider: profile._id,
      serviceKey: { $in: removed },
      status: { $in: ACTIVE_JOB_STATUSES },
    })
    if (activeWithRemoved > 0) {
      throw new HttpError(409, 'Cannot remove a skill used by an active job.')
    }
  }

  const existingMap = new Map(profile.skills.map((s) => [s.key, s]))
  profile.skills = [...validSet].map(
    (key) => existingMap.get(key) ?? { key, status: 'unverified' as const },
  )
  await profile.save()
  return serializeProviderProfile(profile)
}

export async function submitVerification(userId: string) {
  const profile = await getActiveProviderProfile(userId)
  if (profile.skills.length === 0) {
    throw new HttpError(400, 'Select at least one skill before submitting for verification.')
  }
  const settings = await getAssistanceSettings()
  const docs = await ServiceDocumentModel.find({
    service: 'assistance',
    provider: profile._id,
    vehicle: { $exists: false },
  }).select('kind status')
  const docKinds = new Set(docs.map((d) => d.kind))
  const missing = settings.requiredDocuments.filter((k) => !docKinds.has(k))
  if (missing.length > 0) {
    throw new HttpError(400, `Missing required documents: ${missing.join(', ')}.`)
  }

  if (profile.verificationStatus === 'unverified' || profile.verificationStatus === 'rejected') {
    profile.verificationStatus = 'pending'
    profile.submittedAt = new Date()
    profile.rejectionReason = undefined
  }
  for (const s of profile.skills) {
    if (s.status === 'unverified' || s.status === 'rejected') {
      s.status = 'pending'
      s.rejectionReason = undefined
    }
  }
  await profile.save()
  return serializeProviderProfile(profile)
}

export async function uploadProviderDocument(
  userId: string,
  input: { kind: string; fileId: string; expiresOn?: string },
  vehicleId?: string,
) {
  const profile = await getActiveProviderProfile(userId)
  if (input.expiresOn && input.expiresOn < new Date().toISOString().slice(0, 10)) {
    throw new HttpError(400, 'Document expiry date cannot be in the past.')
  }
  const [file] = await assertOwnedFiles(userId, [input.fileId], 'assistance_document')
  if (!file) throw new HttpError(400, 'Uploaded document file is missing or invalid.')

  if (vehicleId) {
    const vehicle = await AssistanceVehicleModel.findOne({ _id: vehicleId, provider: profile._id })
    if (!vehicle) throw new HttpError(404, 'Assistance vehicle not found.')
  }

  await ServiceDocumentModel.deleteMany({
    service: 'assistance',
    provider: profile._id,
    vehicle: vehicleId ?? { $exists: false },
    kind: input.kind,
  })

  const doc = await ServiceDocumentModel.create({
    service: 'assistance',
    owner: userId,
    provider: profile._id,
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
    createdAt: doc.createdAt.getTime(),
  }
}

export async function getOwnDocumentUrl(userId: string, docId: string) {
  const doc = await ServiceDocumentModel.findOne({
    _id: docId,
    service: 'assistance',
    owner: userId,
  })
  if (!doc) throw new HttpError(404, 'Document not found.')
  const file = await StoredFileModel.findOne({ _id: doc.file, status: 'active' })
  if (!file) throw new HttpError(404, 'File not found.')
  return createSignedDownloadUrl({
    publicId: file.publicId,
    resourceType: file.resourceType,
    format: file.format,
  })
}

export async function setOnlineStatus(userId: string, isOnline: boolean) {
  const profile = await getActiveProviderProfile(userId)
  if (isOnline) {
    if (profile.isSuspended) throw new HttpError(403, 'Your assistance account is suspended.')
    if (profile.verificationStatus !== 'verified') {
      throw new HttpError(403, 'Only verified providers can go online.')
    }
    if (!profile.skills.some((s) => s.status === 'verified')) {
      throw new HttpError(403, 'At least one verified skill is required to go online.')
    }
  } else {
    profile.lastLocation = undefined
    await DispatchOfferModel.updateMany(
      { provider: profile._id, status: 'open' },
      { $set: { status: 'withdrawn', answeredAt: new Date() } },
    )
  }
  profile.isOnline = isOnline
  await profile.save()
  return serializeProviderProfile(profile)
}

export async function updateLocation(
  userId: string,
  input: { lat: number; lng: number; accuracyM: number },
): Promise<void> {
  const profile = await getActiveProviderProfile(userId)
  const activeJob = await AssistanceRequestModel.findOne({
    provider: profile._id,
    status: { $in: ACTIVE_JOB_STATUSES },
  }).select('customer code')

  if (!profile.isOnline && !activeJob) {
    throw new HttpError(409, 'Go online or accept a job before sharing location.')
  }

  const now = new Date()
  profile.lastLocation = { ...input, updatedAt: now }
  await profile.save()

  if (activeJob) {
    emitToUser(activeJob.customer.toString(), 'assistance:location', {
      code: activeJob.code,
      lat: input.lat,
      lng: input.lng,
      accuracyM: input.accuracyM,
      updatedAt: now.getTime(),
    })
  }
}

export async function getDashboard(userId: string) {
  const profile = await getActiveProviderProfile(userId)
  const [openOffers, activeJobs, completedCount] = await Promise.all([
    DispatchOfferModel.countDocuments({
      provider: profile._id,
      status: 'open',
      expiresAt: { $gt: new Date() },
    }),
    AssistanceRequestModel.countDocuments({
      provider: profile._id,
      status: { $in: ACTIVE_JOB_STATUSES },
    }),
    AssistanceRequestModel.countDocuments({
      provider: profile._id,
      status: 'closed',
    }),
  ])
  return {
    isOnline: profile.isOnline,
    verificationStatus: profile.verificationStatus,
    openOffers,
    activeJobs,
    completedJobs: completedCount,
    ratingAverage: profile.ratingAverage,
    ratingCount: profile.ratingCount,
  }
}

export async function listVehicles(userId: string) {
  const profile = await getActiveProviderProfile(userId)
  const items = await AssistanceVehicleModel.find({ provider: profile._id }).sort({ createdAt: -1 })
  return items.map((v) => ({
    id: v.id,
    label: v.label,
    registration: v.registration,
    kind: v.kind,
    canTow: v.canTow,
    towCapacityKg: v.towCapacityKg,
    equipment: v.equipment,
    revision: v.revision,
    status: v.status,
    rejectionReason: v.rejectionReason,
  }))
}

export async function createVehicle(
  userId: string,
  input: {
    label: string
    registration: string
    kind: string
    canTow: boolean
    towCapacityKg?: number
    equipment: string[]
  },
) {
  const profile = await getActiveProviderProfile(userId)
  if (input.canTow && !input.towCapacityKg) {
    throw new HttpError(400, 'Tow capacity is required for tow-capable vehicles.')
  }
  try {
    const vehicle = await AssistanceVehicleModel.create({
      provider: profile._id,
      owner: userId,
      ...input,
      registration: input.registration.toUpperCase(),
      status: 'pending',
      revision: 1,
    })
    return {
      id: vehicle.id,
      label: vehicle.label,
      registration: vehicle.registration,
      kind: vehicle.kind,
      canTow: vehicle.canTow,
      towCapacityKg: vehicle.towCapacityKg,
      equipment: vehicle.equipment,
      revision: vehicle.revision,
      status: vehicle.status,
    }
  } catch (err) {
    if (isMongoDuplicateKey(err)) {
      throw new HttpError(409, 'A vehicle with this registration number is already registered.')
    }
    throw err
  }
}

export async function updateVehicle(
  userId: string,
  vehicleId: string,
  input: {
    label: string
    registration: string
    kind: string
    canTow: boolean
    towCapacityKg?: number
    equipment: string[]
  },
) {
  const profile = await getActiveProviderProfile(userId)
  const vehicle = await AssistanceVehicleModel.findOne({ _id: vehicleId, provider: profile._id })
  if (!vehicle) throw new HttpError(404, 'Vehicle not found.')
  if (input.canTow && !input.towCapacityKg) {
    throw new HttpError(400, 'Tow capacity is required for tow-capable vehicles.')
  }
  const activeCount = await AssistanceRequestModel.countDocuments({
    provider: profile._id,
    status: { $in: ACTIVE_JOB_STATUSES },
  })
  if (activeCount > 0) {
    throw new HttpError(409, 'Cannot edit vehicle while you have an active job.')
  }
  Object.assign(vehicle, input, {
    registration: input.registration.toUpperCase(),
    status: 'pending',
    rejectionReason: undefined,
    revision: vehicle.revision + 1,
  })
  await vehicle.save()
  return {
    id: vehicle.id,
    label: vehicle.label,
    registration: vehicle.registration,
    kind: vehicle.kind,
    canTow: vehicle.canTow,
    towCapacityKg: vehicle.towCapacityKg,
    equipment: vehicle.equipment,
    revision: vehicle.revision,
    status: vehicle.status,
  }
}

export async function deleteVehicle(userId: string, vehicleId: string): Promise<void> {
  const profile = await getActiveProviderProfile(userId)
  const activeCount = await AssistanceRequestModel.countDocuments({
    provider: profile._id,
    status: { $in: ACTIVE_JOB_STATUSES },
  })
  if (activeCount > 0) {
    throw new HttpError(409, 'Cannot delete vehicle while you have an active job.')
  }
  const deleted = await AssistanceVehicleModel.findOneAndDelete({
    _id: vehicleId,
    provider: profile._id,
  })
  if (!deleted) throw new HttpError(404, 'Vehicle not found.')
}

/** Open offers strictly mask customer name, phone, exact pin, landmark, and plate. */
export async function listOpenOffers(userId: string) {
  const profile = await getActiveProviderProfile(userId)
  const offers = await DispatchOfferModel.find({
    provider: profile._id,
    status: 'open',
    expiresAt: { $gt: new Date() },
  }).sort({ expiresAt: 1 })

  const requests = await AssistanceRequestModel.find({
    _id: { $in: offers.map((o) => o.request) },
  }).select('code serviceKey serviceName isEmergency location.area vehicle.kind priceTotal priceState')
  const reqMap = new Map(requests.map((r) => [r.id, r]))

  return offers
    .map((o) => {
      const r = reqMap.get(o.request.toString())
      if (!r) return null
      return {
        id: o.id,
        requestCode: r.code,
        service: r.serviceKey,
        serviceName: r.serviceName,
        isEmergency: r.isEmergency,
        vehicleKind: r.vehicle.kind,
        area: r.location.area ?? 'Nearby area',
        distanceKm: o.distanceKm,
        priceTotal: r.priceTotal,
        needsQuote: r.priceTotal == null,
        expiresAt: o.expiresAt.getTime(),
      }
    })
    .filter(Boolean)
}

export async function acceptOffer(
  userId: string,
  offerId: string,
  quote?: { lines: PriceLine[]; note?: string },
) {
  const profile = await getActiveProviderProfile(userId)
  if (profile.isSuspended) throw new HttpError(403, 'Account is suspended.')

  const busy = await AssistanceRequestModel.exists({
    provider: profile._id,
    status: { $in: ACTIVE_JOB_STATUSES },
  })
  if (busy) throw new HttpError(409, 'Finish your active job before accepting another offer.')

  const offer = await DispatchOfferModel.findOne({
    _id: offerId,
    provider: profile._id,
    status: 'open',
    expiresAt: { $gt: new Date() },
  })
  if (!offer) throw new HttpError(409, 'Offer has expired or is no longer available.')

  const req = await AssistanceRequestModel.findById(offer.request)
  if (!req || req.status !== 'searching') {
    throw new HttpError(409, 'This request has already been taken.')
  }
  if (req.priceTotal == null && (!quote || quote.lines.length === 0)) {
    throw new HttpError(400, 'Please include a quote for this request.')
  }

  // Atomic claim: first provider to flip `searching` -> `assigned` wins.
  const now = new Date()
  const quoteObj =
    req.priceTotal == null && quote
      ? {
          id: crypto.randomUUID(),
          provider: profile._id,
          lines: quote.lines,
          total: sumPriceLines(quote.lines),
          note: quote.note,
          status: 'pending' as const,
          expiresAt: new Date(now.getTime() + 10 * 60_000),
          createdAt: now,
        }
      : undefined

  const claimed = await AssistanceRequestModel.findOneAndUpdate(
    { _id: req._id, status: 'searching' },
    {
      $set: {
        status: 'assigned',
        provider: profile._id,
        providerUser: profile.user,
        assignedAt: now,
        ...(quoteObj ? { priceState: 'quoted' } : {}),
      },
      $push: {
        ...(quoteObj ? { quotes: quoteObj } : {}),
        history: { status: 'assigned', by: 'provider', at: now },
      },
    },
    { returnDocument: 'after' },
  )
  if (!claimed) {
    throw new HttpError(409, 'This request has already been accepted by another provider.')
  }

  await DispatchOfferModel.updateOne(
    { _id: offer._id },
    { $set: { status: 'accepted', answeredAt: now } },
  )
  await withdrawOpenOffers(claimed._id)

  await notify([
    {
      user: claimed.customer,
      kind: 'assistance',
      title: quoteObj ? 'Provider sent a quote' : 'Provider assigned',
      body: quoteObj
        ? `${profile.contactName} sent a ₹${quoteObj.total} quote for ${claimed.code}.`
        : `${profile.contactName} is assigned to your request ${claimed.code}.`,
      link: `/assistance/requests/${claimed.code}`,
    },
  ])

  return serializeProviderJob(claimed)
}

export async function declineOffer(userId: string, offerId: string): Promise<void> {
  const profile = await getActiveProviderProfile(userId)
  const offer = await DispatchOfferModel.findOneAndUpdate(
    { _id: offerId, provider: profile._id, status: 'open' },
    { $set: { status: 'declined', answeredAt: new Date() } },
    { returnDocument: 'after' },
  )
  if (!offer) throw new HttpError(409, 'Offer has already expired or been answered.')
  await maybeAdvanceAfterDecline(offer.request, offer.wave)
}

export async function listJobs(userId: string, page: number, limit: number, group?: string) {
  const profile = await getActiveProviderProfile(userId)
  const filter: Record<string, unknown> = { provider: profile._id }
  if (group === 'active') filter.status = { $in: ACTIVE_JOB_STATUSES }
  if (group === 'finished') filter.status = { $in: ['completed', 'closed', 'cancelled'] }

  const [items, total] = await Promise.all([
    AssistanceRequestModel.find(filter)
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit),
    AssistanceRequestModel.countDocuments(filter),
  ])
  return { items: items.map(serializeProviderJob), total, page, limit }
}

export async function getJob(userId: string, code: string) {
  const profile = await getActiveProviderProfile(userId)
  const job = await AssistanceRequestModel.findOne({
    code: code.toUpperCase(),
    provider: profile._id,
  })
  if (!job) throw new HttpError(404, 'Job not found.')
  return serializeProviderJob(job)
}

export async function advanceJobStatus(
  userId: string,
  code: string,
  nextStatus: 'en_route' | 'arrived' | 'loaded' | 'delivered' | 'completed',
) {
  const profile = await getActiveProviderProfile(userId)
  const job = await AssistanceRequestModel.findOne({
    code: code.toUpperCase(),
    provider: profile._id,
  })
  if (!job) throw new HttpError(404, 'Job not found.')
  if (job.quotes.some((q) => q.status === 'pending')) {
    throw new HttpError(409, 'Wait for the customer to answer your quote first.')
  }

  const allowedTransitions: Record<string, string[]> = {
    assigned: ['en_route'],
    en_route: ['arrived'],
    in_progress: job.requiresTow ? ['loaded'] : ['completed'],
    loaded: ['delivered'],
    delivered: ['completed'],
  }
  if (!(allowedTransitions[job.status] ?? []).includes(nextStatus)) {
    throw new HttpError(409, `Cannot move job from ${job.status} to ${nextStatus}.`)
  }
  if (nextStatus === 'completed' && job.extras.some((e) => e.status === 'waiting')) {
    throw new HttpError(409, 'Wait for the customer to answer the pending extra charge.')
  }

  const update: Record<string, unknown> = { status: nextStatus }
  if (nextStatus === 'arrived') update.startCode = generateStartCode()
  if (nextStatus === 'completed') update.completedAt = new Date()

  const updated = await AssistanceRequestModel.findOneAndUpdate(
    { _id: job._id, status: job.status },
    {
      $set: update,
      $push: { history: { status: nextStatus, by: 'provider', at: new Date() } },
    },
    { returnDocument: 'after' },
  )
  if (!updated) throw new HttpError(409, 'Job status changed. Please refresh.')

  await notify([
    {
      user: updated.customer,
      kind: 'assistance',
      title: `Assistance update: ${nextStatus.replace('_', ' ')}`,
      body: `Your request ${updated.code} is now ${nextStatus.replace('_', ' ')}.`,
      link: `/assistance/requests/${updated.code}`,
    },
  ])
  return serializeProviderJob(updated)
}

export async function startJobWithCode(userId: string, code: string, startCode: string) {
  const profile = await getActiveProviderProfile(userId)
  const job = await AssistanceRequestModel.findOne({
    code: code.toUpperCase(),
    provider: profile._id,
  })
  if (!job) throw new HttpError(404, 'Job not found.')
  if (job.status !== 'arrived') {
    throw new HttpError(409, 'You must mark yourself as arrived before starting work.')
  }
  if (job.startCodeAttempts >= 5) {
    throw new HttpError(429, 'Too many incorrect start code attempts.')
  }
  if (job.startCode !== startCode.trim()) {
    await AssistanceRequestModel.updateOne(
      { _id: job._id },
      { $inc: { startCodeAttempts: 1 } },
    )
    throw new HttpError(400, 'Incorrect start code.')
  }

  job.status = 'in_progress'
  job.startedAt = new Date()
  job.startCode = undefined
  job.history.push({ status: 'in_progress', by: 'provider', at: new Date() })
  await job.save()

  await notify([
    {
      user: job.customer,
      kind: 'assistance',
      title: 'Work started',
      body: `Service has started for request ${job.code}.`,
      link: `/assistance/requests/${job.code}`,
    },
  ])
  return serializeProviderJob(job)
}

export async function requestExtraCharge(
  userId: string,
  code: string,
  input: { reason: string; lines: PriceLine[] },
) {
  const profile = await getActiveProviderProfile(userId)
  const job = await AssistanceRequestModel.findOne({
    code: code.toUpperCase(),
    provider: profile._id,
  })
  if (!job) throw new HttpError(404, 'Job not found.')
  if (!['arrived', 'in_progress', 'loaded', 'delivered'].includes(job.status)) {
    throw new HttpError(409, 'Extra charges can only be requested while on the job.')
  }
  if (job.extras.some((e) => e.status === 'waiting')) {
    throw new HttpError(409, 'Another extra charge is already waiting for approval.')
  }
  const total = sumPriceLines(input.lines)
  if (total <= 0) throw new HttpError(400, 'Extra charge amount must be greater than zero.')

  job.extras.push({
    id: crypto.randomUUID(),
    reason: input.reason,
    lines: input.lines,
    total,
    status: 'waiting',
    createdAt: new Date(),
  })
  await job.save()

  await notify([
    {
      user: job.customer,
      kind: 'assistance',
      title: 'Extra charge approval needed',
      body: `Provider requested ₹${total} extra for ${job.code}: ${input.reason}`,
      link: `/assistance/requests/${job.code}`,
    },
  ])
  return serializeProviderJob(job)
}

export async function addJobPhotos(
  userId: string,
  code: string,
  input: { stage: 'before' | 'after'; photoIds: string[] },
) {
  const profile = await getActiveProviderProfile(userId)
  const job = await AssistanceRequestModel.findOne({
    code: code.toUpperCase(),
    provider: profile._id,
  })
  if (!job) throw new HttpError(404, 'Job not found.')

  const files = await assertOwnedFiles(userId, input.photoIds, 'assistance_photo')
  if (input.stage === 'before') {
    job.beforePhotoIds.push(...files.map((f) => f._id))
  } else {
    job.afterPhotoIds.push(...files.map((f) => f._id))
  }
  await job.save()
  return serializeProviderJob(job)
}

export async function cancelJob(userId: string, code: string, reason: string): Promise<void> {
  const profile = await getActiveProviderProfile(userId)
  const job = await AssistanceRequestModel.findOne({
    code: code.toUpperCase(),
    provider: profile._id,
  })
  if (!job) throw new HttpError(404, 'Job not found.')
  if (!['assigned', 'en_route', 'arrived'].includes(job.status)) {
    throw new HttpError(409, 'Job can no longer be cancelled after work has started.')
  }

  job.status = 'searching'
  job.provider = undefined
  job.providerUser = undefined
  job.assignedAt = undefined
  job.startCode = undefined
  job.excludedProviders.push(profile._id)
  job.history.push({ status: 'searching', by: 'provider', note: `Provider cancelled: ${reason}`, at: new Date() })
  await job.save()

  await AssistanceProviderProfileModel.updateOne(
    { _id: profile._id },
    { $inc: { cancelledJobs: 1 } },
  )

  await notify([
    {
      user: job.customer,
      kind: 'assistance',
      title: 'Finding another provider',
      body: `Your previous provider cancelled ${job.code}. We are searching again right away.`,
      link: `/assistance/requests/${job.code}`,
    },
  ])
  await dispatchWave(job._id)
}

export async function getJobFileUrl(userId: string, code: string, fileId: string) {
  const profile = await getActiveProviderProfile(userId)
  const job = await AssistanceRequestModel.findOne({
    code: code.toUpperCase(),
    provider: profile._id,
  })
  if (!job) throw new HttpError(404, 'Job not found.')
  const allowedIds = new Set([
    ...job.photoIds.map((id) => id.toString()),
    ...job.beforePhotoIds.map((id) => id.toString()),
    ...job.afterPhotoIds.map((id) => id.toString()),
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

export async function getEarnings(userId: string) {
  const profile = await getActiveProviderProfile(userId)
  const finished = await AssistanceRequestModel.find({
    provider: profile._id,
    status: { $in: ['completed', 'closed'] },
  })
    .sort({ completedAt: -1 })
    .limit(20)
    .select('code serviceName priceTotal completedAt status')

  const totalEarned = finished.reduce((sum, j) => sum + (j.priceTotal ?? 0), 0)
  return {
    totalEarned,
    jobCount: profile.completedJobs,
    recentJobs: finished.map((j) => ({
      code: j.code,
      serviceName: j.serviceName,
      amount: j.priceTotal ?? 0,
      status: j.status,
      completedAt: (j.completedAt ?? j.createdAt).getTime(),
    })),
  }
}

export async function listReviews(userId: string, page: number, limit: number) {
  await getActiveProviderProfile(userId)
  const filter = { service: 'assistance' as const, subject: userId }
  const [items, total] = await Promise.all([
    ServiceReviewModel.find(filter)
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit),
    ServiceReviewModel.countDocuments(filter),
  ])
  return {
    items: items.map((r) => ({
      id: r.id,
      bookingCode: r.bookingCode,
      rating: r.rating,
      comment: r.comment,
      createdAt: r.createdAt.getTime(),
    })),
    total,
    page,
    limit,
  }
}

export async function createProviderComplaint(
  userId: string,
  code: string,
  input: { category: Complaint['category']; description: string },
) {
  const profile = await getActiveProviderProfile(userId)
  const job = await AssistanceRequestModel.findOne({
    code: code.toUpperCase(),
    provider: profile._id,
  })
  if (!job) throw new HttpError(404, 'Job not found.')
  try {
    const complaint = await ComplaintModel.create({
      reporter: userId,
      against: job.customer,
      assistanceRequest: job._id,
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
      throw new HttpError(409, 'You already have an open complaint for this job.')
    }
    throw err
  }
}
