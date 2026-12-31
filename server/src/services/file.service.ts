import { randomUUID } from 'node:crypto'
import { env } from '../config/env.js'
import { AuditLogModel } from '../models/AuditLog.js'
import { DriverDocumentModel } from '../models/DriverDocument.js'
import { GoodsBookingModel } from '../models/GoodsBooking.js'
import { GoodsVehicleModel } from '../models/GoodsVehicle.js'
import {
  PHOTO_PURPOSES,
  PRIVATE_PURPOSES,
  StoredFileModel,
  type FilePurpose,
  type StoredFileDocument,
} from '../models/StoredFile.js'
import { UserModel } from '../models/User.js'
import { AppError } from '../utils/AppError.js'
import { detectFileSignature, sanitizeFileName } from '../utils/fileSignature.js'
import type { FinalizeUploadInput, SignUploadInput } from '../validators/upload.validators.js'
import * as cloudinaryService from './cloudinary.service.js'
import { findVehicle } from './vehicle.service.js'

const MAX_PHOTO_BYTES = 5 * 1024 * 1024
const MAX_DOCUMENT_BYTES = 10 * 1024 * 1024

const isPrivatePurpose = (purpose: FilePurpose) => PRIVATE_PURPOSES.has(purpose)

function folderFor(ownerId: string, purpose: FilePurpose): string {
  const scope = isPrivatePurpose(purpose) ? 'private' : 'public'
  return `seatgo/${scope}/${purpose}/${ownerId}`
}

function maxBytesFor(purpose: FilePurpose): number {
  return PHOTO_PURPOSES.has(purpose) ? MAX_PHOTO_BYTES : MAX_DOCUMENT_BYTES
}

function resourceTypeForMime(mimeType: string): 'image' | 'raw' {
  return mimeType === 'application/pdf' ? 'raw' : 'image'
}

export function toFileView(file: StoredFileDocument) {
  return {
    id: file.id as string,
    purpose: file.purpose,
    visibility: file.visibility,
    vehicleId: file.vehicle?.toString(),
    provider: file.provider,
    publicId: file.publicId,
    resourceType: file.resourceType,
    format: file.format,
    mimeType: file.mimeType,
    bytes: file.bytes,
    originalName: file.originalName,
    // Never expose a permanent URL for private verification documents.
    secureUrl: file.visibility === 'public' ? file.secureUrl : undefined,
    retainUntil: file.retainUntil?.getTime(),
    createdAt: file.createdAt.getTime(),
  }
}

export async function signUpload(ownerId: string, input: SignUploadInput) {
  if (input.vehicleId) {
    await findVehicle(ownerId, input.vehicleId)
  }

  const isPrivate = isPrivatePurpose(input.purpose)
  const folder = folderFor(ownerId, input.purpose)
  const shortId = randomUUID()
  const resourceType = resourceTypeForMime(input.mimeType)
  const type = isPrivate ? 'authenticated' : 'upload'

  const signed = cloudinaryService.createSignedUpload({
    folder,
    publicId: shortId,
    resourceType,
    type,
  })

  return {
    ...signed,
    purpose: input.purpose,
    visibility: isPrivate ? 'private' : 'public',
    maxBytes: maxBytesFor(input.purpose),
    allowedMimeTypes: PHOTO_PURPOSES.has(input.purpose)
      ? ['image/jpeg', 'image/png', 'image/webp']
      : ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'],
  }
}

export async function finalizeUpload(ownerId: string, input: FinalizeUploadInput) {
  const expectedPrefix = `${folderFor(ownerId, input.purpose)}/`
  if (!input.publicId.startsWith(expectedPrefix)) {
    throw new AppError(403, 'Upload does not belong to your account folder')
  }

  if (input.vehicleId) {
    await findVehicle(ownerId, input.vehicleId)
  }

  const existing = await StoredFileModel.findOne({ publicId: input.publicId })
  if (existing) {
    if (!existing.owner.equals(ownerId)) throw new AppError(403, 'Forbidden')
    return toFileView(existing)
  }

  const isPrivate = isPrivatePurpose(input.purpose)
  const deliveryType = isPrivate ? 'authenticated' : 'upload'

  const remote = await cloudinaryService.getResource(
    input.publicId,
    input.resourceType,
    deliveryType,
  )

  const maxBytes = maxBytesFor(input.purpose)
  if (remote.bytes <= 0 || remote.bytes > maxBytes) {
    await cloudinaryService
      .destroyAsset(remote.publicId, remote.resourceType, deliveryType)
      .catch(() => undefined)
    throw new AppError(400, `File exceeds the maximum allowed size of ${maxBytes} bytes`)
  }

  // Inspect actual file signature (magic bytes) to defeat spoofed extensions/MIME types.
  const inspectUrl = isPrivate
    ? cloudinaryService.createSignedDownloadUrl({
        publicId: remote.publicId,
        resourceType: remote.resourceType,
        format: remote.format || 'pdf',
        ttlSeconds: 60,
      }).url
    : remote.secureUrl

  const head = await cloudinaryService.fetchLeadingBytes(inspectUrl, 32)
  const detected = detectFileSignature(head)

  const isPhoto = PHOTO_PURPOSES.has(input.purpose)
  if (
    !detected ||
    (isPhoto && detected.resourceType !== 'image') ||
    detected.resourceType !== remote.resourceType
  ) {
    await cloudinaryService
      .destroyAsset(remote.publicId, remote.resourceType, deliveryType)
      .catch(() => undefined)
    throw new AppError(
      415,
      isPhoto
        ? 'Only real JPEG, PNG or WebP images are allowed'
        : 'Only real JPEG, PNG, WebP or PDF documents are allowed',
    )
  }

  const retentionDays = isPrivate ? env.DOCUMENT_RETENTION_DAYS : undefined
  const retainUntil = isPrivate
    ? new Date(Date.now() + env.DOCUMENT_RETENTION_DAYS * 86_400_000)
    : undefined

  const created = await StoredFileModel.create({
    owner: ownerId,
    vehicle: input.vehicleId,
    purpose: input.purpose,
    visibility: isPrivate ? 'private' : 'public',
    provider: 'cloudinary',
    publicId: remote.publicId,
    resourceType: remote.resourceType,
    deliveryType,
    format: remote.format || detected.format,
    mimeType: detected.mimeType,
    bytes: remote.bytes,
    originalName: sanitizeFileName(input.fileName),
    secureUrl: isPrivate ? undefined : remote.secureUrl,
    status: 'active',
    retentionDays,
    retainUntil,
  })

  return toFileView(created)
}

export async function listOwnFiles(ownerId: string, purpose?: FilePurpose) {
  const filter: Record<string, unknown> = { owner: ownerId, status: 'active' }
  if (purpose) filter.purpose = purpose
  const files = await StoredFileModel.find(filter).sort({ createdAt: -1 }).limit(100)
  return files.map(toFileView)
}

export async function getOwnFileDownloadUrl(ownerId: string, fileId: string) {
  const file = await StoredFileModel.findOne({ _id: fileId, owner: ownerId, status: 'active' })
  if (!file) throw new AppError(404, 'File not found')

  if (file.visibility === 'public' && file.secureUrl) {
    return { url: file.secureUrl, expiresAt: undefined, mimeType: file.mimeType }
  }

  const signed = cloudinaryService.createSignedDownloadUrl({
    publicId: file.publicId,
    resourceType: file.resourceType,
    format: file.format,
  })
  return { ...signed, mimeType: file.mimeType }
}

export async function deleteOwnFile(ownerId: string, fileId: string) {
  const file = await StoredFileModel.findOne({ _id: fileId, owner: ownerId, status: 'active' })
  if (!file) throw new AppError(404, 'File not found')

  const isInUse = await DriverDocumentModel.exists({
    file: file._id,
    status: { $in: ['pending', 'approved'] },
  })
  if (isInUse) {
    throw new AppError(
      409,
      'This file is attached to a submitted verification document and cannot be deleted',
    )
  }

  const isUsedForGoods =
    (await GoodsBookingModel.exists({
      $or: [{ 'goods.photos': file._id }, { 'proof.photos': file._id }],
    })) ?? (await GoodsVehicleModel.exists({ photos: file._id }))
  if (isUsedForGoods) {
    throw new AppError(409, 'This photo is part of a goods booking or vehicle and cannot be deleted')
  }

  await cloudinaryService.destroyAsset(file.publicId, file.resourceType, file.deliveryType)
  file.set({ status: 'deleted', deletedAt: new Date() })
  await file.save()
}

/** A temporary link to a private photo. The caller decides who may have it. */
export async function getPrivateFileUrl(fileId: string) {
  const file = await StoredFileModel.findOne({
    _id: fileId,
    status: 'active',
    visibility: 'private',
  })
  if (!file) throw new AppError(404, 'File not found')
  const signed = cloudinaryService.createSignedDownloadUrl({
    publicId: file.publicId,
    resourceType: file.resourceType,
    format: file.format,
  })
  return { ...signed, mimeType: file.mimeType }
}

/** Checks that uploads exist, belong to this person and were made for this use. */
export async function assertOwnFiles(owner: string, ids: string[], purpose: FilePurpose) {
  const count = await StoredFileModel.countDocuments({
    _id: { $in: ids },
    owner,
    purpose,
    status: 'active',
  })
  if (count !== ids.length) throw new AppError(404, 'Uploaded photo not found. Add it again.')
}

export async function getDriverDocumentDownloadUrl(driverId: string, documentId: string) {
  const document = await DriverDocumentModel.findOne({ _id: documentId, driver: driverId })
  if (!document) throw new AppError(404, 'Document not found')

  if (!document.file) {
    return { url: document.fileUrl, expiresAt: undefined }
  }

  return getOwnFileDownloadUrl(driverId, document.file.toString())
}

export async function getAdminDocumentDownloadUrl(adminId: string, documentId: string) {
  const document = await DriverDocumentModel.findById(documentId)
  if (!document) throw new AppError(404, 'Document not found')

  let url: string
  let expiresAt: number | undefined

  if (document.file) {
    const file = await StoredFileModel.findOne({ _id: document.file, status: 'active' })
    if (!file) throw new AppError(404, 'Document file is no longer available')
    const signed = cloudinaryService.createSignedDownloadUrl({
      publicId: file.publicId,
      resourceType: file.resourceType,
      format: file.format,
    })
    url = signed.url
    expiresAt = signed.expiresAt
  } else {
    url = document.fileUrl
  }

  const owner = await UserModel.findById(document.driver).select('name').lean()
  await AuditLogModel.create({
    admin: adminId,
    action: 'document.accessed',
    target: document.driver,
    summary: `${owner?.name ?? 'Former driver'}, ${document.kind.replace(/_/g, ' ')}`,
  })

  return { url, expiresAt }
}

/** Deletes expired private verification documents from Cloudinary and marks them deleted. */
export async function purgeExpiredDocuments(adminId?: string) {
  const now = new Date()
  const expired = await StoredFileModel.find({
    visibility: 'private',
    status: 'active',
    retainUntil: { $lte: now },
    holdReason: { $exists: false },
  }).limit(100)

  let deletedCount = 0
  const failedIds: string[] = []

  for (const file of expired) {
    try {
      await cloudinaryService.destroyAsset(file.publicId, file.resourceType, file.deliveryType)
      file.set({ status: 'deleted', deletedAt: new Date() })
      await file.save()
      deletedCount += 1

      if (adminId) {
        await AuditLogModel.create({
          admin: adminId,
          action: 'document.deleted',
          target: file.owner,
          summary: `Retention expired: ${file.purpose.replace(/_/g, ' ')}`,
        })
      }
    } catch {
      failedIds.push(file.id as string)
    }
  }

  return { scanned: expired.length, deletedCount, failedIds }
}
