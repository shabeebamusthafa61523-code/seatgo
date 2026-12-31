import type { Types } from 'mongoose'
import {
  AssistanceProviderProfileModel,
  type AssistanceProviderProfileDocument,
} from '../models/AssistanceProviderProfile.js'
import {
  ACTIVE_JOB_STATUSES,
  AssistanceRequestModel,
  type AssistanceRequestDocument,
} from '../models/AssistanceRequest.js'
import { DispatchOfferModel } from '../models/DispatchOffer.js'
import {
  getAssistanceSettings,
  haversineKm,
  roundDistanceKm,
} from './assistanceConfig.service.js'
import { cancelJobByKey, registerJobHandler, scheduleJob } from './job.service.js'
import { notify } from './notification.service.js'

const WAVE_EXPIRE_JOB_TYPE = 'assistance.wave_expire'

function waveJobKey(requestId: string, wave: number): string {
  return `assistance:wave:${requestId}:w${wave}`
}

async function findEligibleProviders(
  req: AssistanceRequestDocument,
  radiusKm: number,
  alreadyOfferedIds: Set<string>,
): Promise<Array<{ provider: AssistanceProviderProfileDocument; distanceKm: number }>> {
  const excluded = new Set([
    ...req.excludedProviders.map((id) => id.toString()),
    ...alreadyOfferedIds,
  ])

  const busyProviderIds = await AssistanceRequestModel.distinct('provider', {
    status: { $in: ACTIVE_JOB_STATUSES },
    provider: { $exists: true },
  })
  const busySet = new Set(busyProviderIds.map((id) => id.toString()))

  const candidates = await AssistanceProviderProfileModel.find({
    verificationStatus: 'verified',
    isSuspended: false,
    isOnline: true,
    skills: {
      $elemMatch: { key: req.serviceKey, status: 'verified' },
    },
  })

  const matched: Array<{ provider: AssistanceProviderProfileDocument; distanceKm: number }> = []
  for (const provider of candidates) {
    const pid = provider.id
    if (excluded.has(pid) || busySet.has(pid)) continue

    let distanceKm = 0
    if (req.location.pin) {
      const origin =
        provider.lastLocation?.lat != null && provider.lastLocation?.lng != null
          ? { lat: provider.lastLocation.lat, lng: provider.lastLocation.lng }
          : provider.base.pin
      distanceKm = haversineKm(origin, req.location.pin)
      if (!Number.isFinite(distanceKm) || distanceKm > radiusKm || distanceKm > provider.radiusKm) {
        continue
      }
    }

    matched.push({ provider, distanceKm: roundDistanceKm(distanceKm) })
  }

  matched.sort((a, b) => a.distanceKm - b.distanceKm)
  return matched
}

/** Sends the next wave of offers or escalates the request to `needs_operator`. */
export async function dispatchWave(
  requestId: string | Types.ObjectId,
  options?: { startWave?: number; startRadiusKm?: number },
): Promise<void> {
  const req = await AssistanceRequestModel.findById(requestId)
  if (!req || req.status !== 'searching') return

  const settings = await getAssistanceSettings()
  const wave = options?.startWave ?? req.wave
  const radiusKm = options?.startRadiusKm ?? req.currentRadiusKm

  if (wave > settings.maxWaves || radiusKm > settings.maxRadiusKm) {
    await escalateToOperator(req, 'No provider accepted within the search radius.')
    return
  }

  const priorOffers = await DispatchOfferModel.find({ request: req._id }).select('provider')
  const offeredSet = new Set(priorOffers.map((o) => o.provider.toString()))
  const eligible = await findEligibleProviders(req, radiusKm, offeredSet)
  const batch = eligible.slice(0, settings.providersPerWave)

  if (batch.length === 0) {
    // Try widening the radius immediately if there is still room in this search.
    const nextWave = wave + 1
    const nextRadius = radiusKm + settings.radiusStepKm
    if (nextWave > settings.maxWaves || nextRadius > settings.maxRadiusKm) {
      await escalateToOperator(req, 'No eligible providers available nearby.')
      return
    }
    await AssistanceRequestModel.updateOne(
      { _id: req._id, status: 'searching' },
      { $set: { wave: nextWave, currentRadiusKm: nextRadius } },
    )
    await dispatchWave(req._id, { startWave: nextWave, startRadiusKm: nextRadius })
    return
  }

  const expiresAt = new Date(Date.now() + settings.offerSeconds * 1000)

  await AssistanceRequestModel.updateOne(
    { _id: req._id, status: 'searching' },
    { $set: { wave, currentRadiusKm: radiusKm } },
  )

  for (const { provider, distanceKm } of batch) {
    await DispatchOfferModel.create({
      request: req._id,
      requestCode: req.code,
      provider: provider._id,
      providerUser: provider.user,
      wave,
      distanceKm,
      status: 'open',
      expiresAt,
    })

    await notify([
      {
        user: provider.user,
        kind: 'assistance',
        title: req.isEmergency ? 'Emergency assistance request' : 'New assistance request',
        body: `${req.serviceName} near ${req.location.area ?? 'your area'} (${distanceKm} km)`,
        link: '/provider/assistance/offers',
      },
    ])
  }

  await scheduleJob({
    type: WAVE_EXPIRE_JOB_TYPE,
    payload: { requestId: req.id, wave },
    runAt: expiresAt,
    uniqueKey: waveJobKey(req.id, wave),
  })
}

async function escalateToOperator(
  req: AssistanceRequestDocument,
  reason: string,
): Promise<void> {
  const updated = await AssistanceRequestModel.findOneAndUpdate(
    { _id: req._id, status: 'searching' },
    {
      $set: { status: 'needs_operator' },
      $push: {
        history: { status: 'needs_operator', by: 'system', note: reason, at: new Date() },
      },
    },
    { returnDocument: 'after' },
  )
  if (!updated) return

  await notify([
    {
      user: updated.customer,
      kind: 'assistance',
      title: 'SeatGo team notified',
      body: `We are manually finding help for request ${updated.code}.`,
      link: `/assistance/requests/${updated.code}`,
    },
  ])
}

/** Handles wave timer expiry from the persistent MongoDB job scheduler. */
export async function handleWaveExpiry(requestId: string, wave: number): Promise<void> {
  const req = await AssistanceRequestModel.findById(requestId)
  if (!req || req.status !== 'searching' || req.wave !== wave) return

  await DispatchOfferModel.updateMany(
    { request: req._id, wave, status: 'open' },
    { $set: { status: 'expired', answeredAt: new Date() } },
  )

  const settings = await getAssistanceSettings()
  await dispatchWave(req._id, {
    startWave: wave + 1,
    startRadiusKm: req.currentRadiusKm + settings.radiusStepKm,
  })
}

/** Advances immediately to the next wave when all offers in the current wave are declined. */
export async function maybeAdvanceAfterDecline(requestId: Types.ObjectId, wave: number): Promise<void> {
  const remainingOpen = await DispatchOfferModel.countDocuments({
    request: requestId,
    wave,
    status: 'open',
  })
  if (remainingOpen > 0) return

  const req = await AssistanceRequestModel.findById(requestId)
  if (!req || req.status !== 'searching' || req.wave !== wave) return

  await cancelJobByKey(waveJobKey(req.id, wave))
  const settings = await getAssistanceSettings()
  await dispatchWave(req._id, {
    startWave: wave + 1,
    startRadiusKm: req.currentRadiusKm + settings.radiusStepKm,
  })
}

export async function withdrawOpenOffers(requestId: Types.ObjectId): Promise<void> {
  const req = await AssistanceRequestModel.findById(requestId).select('wave')
  await DispatchOfferModel.updateMany(
    { request: requestId, status: 'open' },
    { $set: { status: 'withdrawn', answeredAt: new Date() } },
  )
  if (req) {
    await cancelJobByKey(waveJobKey(req.id, req.wave))
  }
}

registerJobHandler(WAVE_EXPIRE_JOB_TYPE, async (payload) => {
  const requestId = String(payload.requestId ?? '')
  const wave = Number(payload.wave ?? 0)
  if (!requestId || !wave) return
  await handleWaveExpiry(requestId, wave)
})
