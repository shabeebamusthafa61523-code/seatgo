import { AuditLogModel } from '../models/AuditLog.js'
import {
  DEFAULT_PLATFORM_SETTINGS,
  PlatformSettingsModel,
  type PlatformSettingsDocument,
} from '../models/PlatformSettings.js'
import type { PlatformSettingsInput } from '../validators/admin.validators.js'

function serializeSettings(doc: PlatformSettingsDocument) {
  return {
    services: {
      rides: doc.services.rides,
      goods: doc.services.goods,
      rental: doc.services.rental,
      assistance: doc.services.assistance,
    },
    maintenance: {
      enabled: doc.maintenance.enabled,
      message: doc.maintenance.message,
    },
    support: {
      phone: doc.support.phone ?? '',
      email: doc.support.email ?? '',
      whatsapp: doc.support.whatsapp ?? '',
      emergencyPhone: doc.support.emergencyPhone ?? '',
    },
    termsVersion: doc.termsVersion,
    updatedAt: doc.updatedAt.getTime(),
  }
}

export type PlatformStatus = {
  services: {
    rides: boolean
    goods: boolean
    rental: boolean
    assistance: boolean
  }
  maintenance: {
    enabled: boolean
    message: string
  }
  support: {
    phone: string
    email: string
    whatsapp: string
    emergencyPhone: string
  }
}

let cache: { value: PlatformStatus; expiresAt: number } | null = null
const CACHE_TTL_MS = 5_000

function toPublicStatus(doc: PlatformSettingsDocument): PlatformStatus {
  return {
    services: {
      rides: doc.services.rides,
      goods: doc.services.goods,
      rental: doc.services.rental,
      assistance: doc.services.assistance,
    },
    maintenance: {
      enabled: doc.maintenance.enabled,
      message: doc.maintenance.message,
    },
    support: {
      phone: doc.support.phone ?? '',
      email: doc.support.email ?? '',
      whatsapp: doc.support.whatsapp ?? '',
      emergencyPhone: doc.support.emergencyPhone ?? '',
    },
  }
}

export async function getCachedPlatformStatus(): Promise<PlatformStatus> {
  if (cache && cache.expiresAt > Date.now()) return cache.value
  const doc = await PlatformSettingsModel.findOneAndUpdate(
    { key: 'default' },
    { $setOnInsert: DEFAULT_PLATFORM_SETTINGS },
    { upsert: true, returnDocument: 'after' },
  )
  const value = toPublicStatus(doc)
  cache = { value, expiresAt: Date.now() + CACHE_TTL_MS }
  return value
}

export async function getPlatformSettings() {
  const doc = await PlatformSettingsModel.findOneAndUpdate(
    { key: 'default' },
    { $setOnInsert: DEFAULT_PLATFORM_SETTINGS },
    { upsert: true, returnDocument: 'after' },
  )
  return serializeSettings(doc)
}

export async function updatePlatformSettings(adminId: string, input: PlatformSettingsInput) {
  const current = await PlatformSettingsModel.findOneAndUpdate(
    { key: 'default' },
    { $setOnInsert: DEFAULT_PLATFORM_SETTINGS },
    { upsert: true, returnDocument: 'after' },
  )

  if (input.services) {
    current.services = { ...current.services, ...input.services }
  }
  if (input.maintenance) {
    current.maintenance = { ...current.maintenance, ...input.maintenance }
  }
  if (input.support) {
    current.support = { ...current.support, ...input.support }
  }
  if (input.termsVersion !== undefined) {
    current.termsVersion = input.termsVersion
  }
  current.updatedBy = adminId as unknown as typeof current.updatedBy
  await current.save()

  await AuditLogModel.create({
    admin: adminId,
    action: 'platform_settings.updated',
    target: current._id,
    summary: 'Platform settings',
  })

  cache = null
  return serializeSettings(current)
}
