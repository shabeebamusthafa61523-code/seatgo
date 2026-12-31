import { api } from '@/services/api'

export type UploadPurpose =
  | 'profile_photo'
  | 'vehicle_photo'
  | 'driving_licence'
  | 'vehicle_registration'
  | 'insurance'
  | 'permit'
  | 'goods_photo'
  | 'delivery_proof'
  | 'assistance_photo'
  | 'assistance_document'
  | 'rental_vehicle_photo'
  | 'rental_document'
  | 'condition_photo'
  | 'damage_photo'
  | 'renter_identity'

interface SignedUploadResponse {
  cloudName: string
  apiKey: string
  timestamp: number
  signature: string
  folder: string
  publicId: string
  resourceType: 'image' | 'raw'
  type: 'upload' | 'authenticated'
  uploadUrl: string
  purpose: UploadPurpose
  visibility: 'public' | 'private'
  maxBytes: number
  allowedMimeTypes: string[]
}

export interface UploadedFile {
  id: string
  purpose: UploadPurpose
  visibility: 'public' | 'private'
  vehicleId?: string
  provider: 'cloudinary'
  publicId: string
  resourceType: 'image' | 'raw'
  format: string
  mimeType: string
  bytes: number
  originalName: string
  secureUrl?: string
  retainUntil?: number
  createdAt: number
}

/**
 * Performs the 3-step secure signed Cloudinary upload:
 * 1. Request short-lived signed params from the backend (API secret never leaves server).
 * 2. Upload the file directly to Cloudinary.
 * 3. Finalize on the backend, which validates size + magic bytes and records metadata in MongoDB.
 */
export async function uploadFile(
  file: File,
  purpose: UploadPurpose,
  vehicleId?: string,
): Promise<UploadedFile> {
  const { data: signed } = await api.post<SignedUploadResponse>('/uploads/sign', {
    purpose,
    mimeType: file.type,
    bytes: file.size,
    fileName: file.name,
    ...(vehicleId ? { vehicleId } : {}),
  })

  if (file.size > signed.maxBytes) {
    throw new Error(`File must be ${Math.round(signed.maxBytes / (1024 * 1024))} MB or smaller.`)
  }
  if (!signed.allowedMimeTypes.includes(file.type)) {
    throw new Error('This file type is not supported.')
  }

  const form = new FormData()
  form.append('file', file)
  form.append('api_key', signed.apiKey)
  form.append('timestamp', String(signed.timestamp))
  form.append('signature', signed.signature)
  form.append('folder', signed.folder)
  const shortPublicId = signed.publicId.split('/').pop() ?? signed.publicId
  form.append('public_id', shortPublicId)
  form.append('type', signed.type)

  const uploadRes = await fetch(signed.uploadUrl, { method: 'POST', body: form })
  if (!uploadRes.ok) {
    throw new Error('Could not upload the file. Please try again.')
  }

  const cloudinaryPayload = (await uploadRes.json()) as {
    public_id: string
    resource_type?: 'image' | 'raw'
  }

  const { data: finalized } = await api.post<UploadedFile>('/uploads/finalize', {
    purpose,
    publicId: cloudinaryPayload.public_id,
    resourceType: cloudinaryPayload.resource_type ?? signed.resourceType,
    fileName: file.name,
    ...(vehicleId ? { vehicleId } : {}),
  })

  return finalized
}
