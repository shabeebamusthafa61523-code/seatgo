import { v2 as cloudinary } from 'cloudinary'
import { env } from '../config/env.js'
import { AppError } from '../utils/AppError.js'

export interface CloudinaryConfig {
  cloudName: string
  apiKey: string
  apiSecret: string
}

export interface SignedUploadParams {
  cloudName: string
  apiKey: string
  timestamp: number
  signature: string
  folder: string
  publicId: string
  resourceType: 'image' | 'raw'
  type: 'upload' | 'authenticated'
  uploadUrl: string
}

export interface RemoteResource {
  publicId: string
  resourceType: 'image' | 'raw'
  deliveryType: 'upload' | 'authenticated'
  bytes: number
  format: string
  secureUrl: string
}

let configured = false

function readConfig(): CloudinaryConfig {
  const cloudName = env.CLOUDINARY_CLOUD_NAME
  const apiKey = env.CLOUDINARY_API_KEY
  const apiSecret = env.CLOUDINARY_API_SECRET
  if (!cloudName || !apiKey || !apiSecret) {
    throw new AppError(503, 'Cloudinary storage is not configured on the server')
  }
  return { cloudName, apiKey, apiSecret }
}

function ensureConfigured(): CloudinaryConfig {
  const config = readConfig()
  if (!configured) {
    cloudinary.config({
      cloud_name: config.cloudName,
      api_key: config.apiKey,
      api_secret: config.apiSecret,
      secure: true,
    })
    configured = true
  }
  return config
}

export function isCloudinaryConfigured(): boolean {
  return Boolean(
    env.CLOUDINARY_CLOUD_NAME && env.CLOUDINARY_API_KEY && env.CLOUDINARY_API_SECRET,
  )
}

/** Generates short-lived signed upload parameters without exposing the API secret. */
export function createSignedUpload(options: {
  folder: string
  publicId: string
  resourceType: 'image' | 'raw'
  type: 'upload' | 'authenticated'
}): SignedUploadParams {
  const { cloudName, apiKey, apiSecret } = ensureConfigured()
  const timestamp = Math.floor(Date.now() / 1000)

  const paramsToSign = {
    folder: options.folder,
    public_id: options.publicId,
    timestamp,
    type: options.type,
  }
  const signature = cloudinary.utils.api_sign_request(paramsToSign, apiSecret)

  return {
    cloudName,
    apiKey,
    timestamp,
    signature,
    folder: options.folder,
    publicId: `${options.folder}/${options.publicId}`,
    resourceType: options.resourceType,
    type: options.type,
    uploadUrl: `https://api.cloudinary.com/v1_1/${cloudName}/${options.resourceType}/upload`,
  }
}

/** Fetches asset metadata from Cloudinary Admin API. */
export async function getResource(
  publicId: string,
  resourceType: 'image' | 'raw',
  deliveryType: 'upload' | 'authenticated',
): Promise<RemoteResource> {
  ensureConfigured()
  let raw: {
    public_id: string
    resource_type: 'image' | 'raw'
    type: 'upload' | 'authenticated'
    bytes: number
    format?: string
    secure_url: string
  }
  try {
    raw = (await cloudinary.api.resource(publicId, {
      resource_type: resourceType,
      type: deliveryType,
    })) as typeof raw
  } catch (error: unknown) {
    const httpCode =
      (error as { error?: { http_code?: number }; http_code?: number })?.error?.http_code ??
      (error as { http_code?: number })?.http_code
    if (httpCode === 404) {
      throw new AppError(404, 'Uploaded file not found')
    }
    throw error
  }

  return {
    publicId: raw.public_id,
    resourceType: raw.resource_type,
    deliveryType: raw.type,
    bytes: raw.bytes,
    format: raw.format ?? '',
    secureUrl: raw.secure_url,
  }
}

/** Generates a temporary authorized download URL for a private authenticated asset. */
export function createSignedDownloadUrl(options: {
  publicId: string
  resourceType: 'image' | 'raw'
  format: string
  ttlSeconds?: number
}): { url: string; expiresAt: number } {
  ensureConfigured()
  const ttl = options.ttlSeconds ?? env.DOCUMENT_URL_TTL_SECONDS
  const expiresAtSec = Math.floor(Date.now() / 1000) + ttl

  const url = cloudinary.utils.private_download_url(options.publicId, options.format, {
    resource_type: options.resourceType,
    type: 'authenticated',
    expires_at: expiresAtSec,
    attachment: false,
  })

  return { url, expiresAt: expiresAtSec * 1000 }
}

/** Downloads only the leading bytes of a Cloudinary asset to verify its magic signature. */
export async function fetchLeadingBytes(url: string, length = 32): Promise<Buffer> {
  const response = await fetch(url, {
    headers: { Range: `bytes=0-${length - 1}` },
  })
  if (!response.ok) {
    throw new AppError(502, `Could not read uploaded file for validation (HTTP ${response.status})`)
  }
  const arrayBuffer = await response.arrayBuffer()
  return Buffer.from(arrayBuffer).subarray(0, length)
}

/** Permanently deletes an asset from Cloudinary. */
export async function destroyAsset(
  publicId: string,
  resourceType: 'image' | 'raw',
  deliveryType: 'upload' | 'authenticated',
): Promise<void> {
  ensureConfigured()
  await cloudinary.uploader.destroy(publicId, {
    resource_type: resourceType,
    type: deliveryType,
    invalidate: true,
  })
}
