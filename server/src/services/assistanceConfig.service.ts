import crypto from 'node:crypto'
import type { Types } from 'mongoose'
import {
  AssistanceProviderProfileModel,
  type AssistanceProviderProfileDocument,
} from '../models/AssistanceProviderProfile.js'
import {
  ACTIVE_JOB_STATUSES,
  type AssistanceRequestDocument,
  type PriceLine,
} from '../models/AssistanceRequest.js'
import {
  AssistanceSettingsModel,
  CoverageAreaModel,
  DEFAULT_ASSISTANCE_SETTINGS,
  type AssistanceSettingsDocument,
} from '../models/AssistanceSettings.js'
import {
  StoredFileModel,
  type FilePurpose,
  type StoredFileDocument,
} from '../models/StoredFile.js'
import { AppError as HttpError } from '../utils/AppError.js'

export function haversineKm(
  a: { lat: number; lng: number },
  b: { lat: number; lng: number },
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180
  const R = 6371
  const dLat = toRad(b.lat - a.lat)
  const dLng = toRad(b.lng - a.lng)
  const sinLat = Math.sin(dLat / 2)
  const sinLng = Math.sin(dLng / 2)
  const h =
    sinLat * sinLat +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * sinLng * sinLng
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)))
}

export function roundDistanceKm(km: number): number {
  return Math.round(km * 10) / 10
}

export function generateAssistanceCode(): string {
  return `SA${crypto.randomBytes(4).toString('hex').toUpperCase()}`
}

export function generateStartCode(): string {
  return String(crypto.randomInt(1000, 10000))
}

export function sumPriceLines(lines: PriceLine[]): number {
  return lines.reduce((sum, line) => sum + Math.round(line.amount), 0)
}

export async function getAssistanceSettings(): Promise<AssistanceSettingsDocument> {
  return AssistanceSettingsModel.findOneAndUpdate(
    { key: 'default' },
    { $setOnInsert: DEFAULT_ASSISTANCE_SETTINGS },
    { upsert: true, returnDocument: 'after' },
  )
}

export async function ensureCoverageOpen(area?: string): Promise<void> {
  const count = await CoverageAreaModel.countDocuments({ service: 'assistance' })
  if (count === 0) return
  if (!area) return
  const match = await CoverageAreaModel.findOne({
    service: 'assistance',
    name: new RegExp(`^${area.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i'),
  })
  if (match && !match.isActive) {
    throw new HttpError(400, 'Vehicle assistance is currently closed in this area.')
  }
}

export async function assertOwnedFiles(
  ownerId: string | Types.ObjectId,
  fileIds: string[],
  purpose: FilePurpose,
): Promise<StoredFileDocument[]> {
  if (fileIds.length === 0) return []
  const uniqueIds = [...new Set(fileIds)]
  const files = await StoredFileModel.find({
    _id: { $in: uniqueIds },
    owner: ownerId,
    purpose,
    status: 'active',
  })
  if (files.length !== uniqueIds.length) {
    throw new HttpError(400, 'One or more uploaded files are missing or invalid.')
  }
  return files
}

export function computeCancellationFee(
  req: AssistanceRequestDocument,
  settings: AssistanceSettingsDocument,
): { allowed: boolean; feeRs: number } {
  if (
    req.status === 'in_progress' ||
    req.status === 'loaded' ||
    req.status === 'delivered' ||
    req.status === 'completed' ||
    req.status === 'closed' ||
    req.status === 'cancelled' ||
    req.status === 'no_provider'
  ) {
    return { allowed: false, feeRs: 0 }
  }
  if (req.isEmergency || !req.assignedAt) {
    return { allowed: true, feeRs: 0 }
  }
  const elapsedMs = Date.now() - req.assignedAt.getTime()
  const freeWindowMs = settings.freeCancelMinutes * 60_000
  return {
    allowed: true,
    feeRs: elapsedMs <= freeWindowMs ? 0 : settings.cancellationFeeRs,
  }
}

export function serializeCustomerRequest(
  req: AssistanceRequestDocument,
  provider?: AssistanceProviderProfileDocument | null,
  settings?: AssistanceSettingsDocument | null,
) {
  const showHelperContact =
    provider != null &&
    (ACTIVE_JOB_STATUSES.includes(req.status) || req.status === 'completed')
  const showStartCode = req.status === 'arrived' && Boolean(req.startCode)
  const cancellation = settings ? computeCancellationFee(req, settings) : undefined

  return {
    id: req.id,
    code: req.code,
    service: req.serviceKey,
    serviceName: req.serviceName,
    requiresTow: req.requiresTow,
    isEmergency: req.isEmergency,
    isSafe: req.isSafe,
    status: req.status,
    vehicle: {
      id: req.vehicle.sourceId.toString(),
      kind: req.vehicle.kind,
      model: req.vehicle.model,
      registration: req.vehicle.registration,
      colour: req.vehicle.colour,
    },
    location: req.location,
    destination: req.destination,
    description: req.description,
    photoIds: req.photoIds.map((id) => id.toString()),
    beforePhotoIds: req.beforePhotoIds.map((id) => id.toString()),
    afterPhotoIds: req.afterPhotoIds.map((id) => id.toString()),
    contact: req.contact,
    price:
      req.priceTotal != null
        ? {
            state: req.priceState,
            lines: req.priceLines,
            total: req.priceTotal,
          }
        : undefined,
    quotes: req.quotes.map((q) => ({
      id: q.id,
      lines: q.lines,
      total: q.total,
      note: q.note,
      status: q.status,
      expiresAt: q.expiresAt.getTime(),
      createdAt: q.createdAt.getTime(),
    })),
    extras: req.extras.map((e) => ({
      id: e.id,
      reason: e.reason,
      lines: e.lines,
      total: e.total,
      status: e.status,
      createdAt: e.createdAt.getTime(),
    })),
    startCode: showStartCode ? req.startCode : undefined,
    helper: showHelperContact
      ? {
          id: provider.id,
          name: provider.contactName,
          businessName: provider.businessName,
          phone: provider.phone,
          ratingAverage: provider.ratingAverage,
          ratingCount: provider.ratingCount,
          position:
            provider.lastLocation?.lat != null && provider.lastLocation?.lng != null
              ? {
                  lat: provider.lastLocation.lat,
                  lng: provider.lastLocation.lng,
                  accuracyM: provider.lastLocation.accuracyM,
                  updatedAt: provider.lastLocation.updatedAt.getTime(),
                }
              : undefined,
        }
      : undefined,
    cancellation,
    cancellationFeeRs: req.cancellationFeeRs,
    cancellationReason: req.cancellationReason,
    rating: req.rating,
    reviewComment: req.reviewComment,
    history: req.history.map((h) => ({
      status: h.status,
      by: h.by,
      note: h.note,
      at: h.at.getTime(),
    })),
    createdAt: req.createdAt.getTime(),
    updatedAt: req.updatedAt.getTime(),
  }
}

export function serializeProviderJob(req: AssistanceRequestDocument) {
  const isActive = ACTIVE_JOB_STATUSES.includes(req.status)
  return {
    id: req.id,
    code: req.code,
    service: req.serviceKey,
    serviceName: req.serviceName,
    requiresTow: req.requiresTow,
    isEmergency: req.isEmergency,
    isSafe: req.isSafe,
    status: req.status,
    vehicle: {
      kind: req.vehicle.kind,
      model: req.vehicle.model,
      registration: req.vehicle.registration,
      colour: req.vehicle.colour,
    },
    location: isActive
      ? req.location
      : { landmark: req.location.area ?? 'Service area', area: req.location.area },
    destination: isActive ? req.destination : undefined,
    description: req.description,
    contact: isActive
      ? req.contact
      : { name: 'Customer' },
    photoIds: req.photoIds.map((id) => id.toString()),
    beforePhotoIds: req.beforePhotoIds.map((id) => id.toString()),
    afterPhotoIds: req.afterPhotoIds.map((id) => id.toString()),
    price:
      req.priceTotal != null
        ? {
            state: req.priceState,
            lines: req.priceLines,
            total: req.priceTotal,
          }
        : undefined,
    isQuotePending: req.quotes.some((q) => q.status === 'pending'),
    quotes: req.quotes.map((q) => ({
      id: q.id,
      lines: q.lines,
      total: q.total,
      note: q.note,
      status: q.status,
      expiresAt: q.expiresAt.getTime(),
    })),
    extras: req.extras.map((e) => ({
      id: e.id,
      reason: e.reason,
      lines: e.lines,
      total: e.total,
      status: e.status,
      createdAt: e.createdAt.getTime(),
    })),
    history: req.history.map((h) => ({
      status: h.status,
      by: h.by,
      note: h.note,
      at: h.at.getTime(),
    })),
    createdAt: req.createdAt.getTime(),
    updatedAt: req.updatedAt.getTime(),
  }
}

export async function getActiveProviderProfile(userId: string) {
  const profile = await AssistanceProviderProfileModel.findOne({ user: userId })
  if (!profile) {
    throw new HttpError(404, 'Assistance provider profile not found.')
  }
  return profile
}
