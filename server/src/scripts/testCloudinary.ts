import { randomUUID } from 'node:crypto'
import { v2 as cloudinary } from 'cloudinary'
import { env } from '../config/env.js'
import {
  createSignedDownloadUrl,
  createSignedUpload,
  destroyAsset,
  fetchLeadingBytes,
  getResource,
  isCloudinaryConfigured,
} from '../services/cloudinary.service.js'
import { detectFileSignature } from '../utils/fileSignature.js'

if (!isCloudinaryConfigured()) {
  console.error('Cloudinary credentials are not set in server/.env')
  process.exit(1)
}

cloudinary.config({
  cloud_name: env.CLOUDINARY_CLOUD_NAME,
  api_key: env.CLOUDINARY_API_KEY,
  api_secret: env.CLOUDINARY_API_SECRET,
  secure: true,
})

// Minimal valid 1x1 PNG
const TINY_PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  'base64',
)

// Minimal valid PDF
const TINY_PDF = Buffer.from(
  '%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF\n',
  'ascii',
)

async function uploadWithSignedParams(
  signed: ReturnType<typeof createSignedUpload>,
  buffer: Buffer,
  fileName: string,
  mimeType: string,
) {
  const form = new FormData()
  form.append('file', new Blob([buffer], { type: mimeType }), fileName)
  form.append('api_key', signed.apiKey)
  form.append('timestamp', String(signed.timestamp))
  form.append('signature', signed.signature)
  form.append('folder', signed.folder)
  form.append('public_id', signed.publicId.split('/').pop()!)
  form.append('type', signed.type)

  const response = await fetch(signed.uploadUrl, { method: 'POST', body: form })
  if (!response.ok) {
    throw new Error(`Upload failed (${response.status}): ${await response.text()}`)
  }
  return (await response.json()) as { public_id: string; secure_url: string; bytes: number }
}

const cleanup: Array<{ publicId: string; resourceType: 'image' | 'raw'; deliveryType: 'upload' | 'authenticated' }> = []

try {
  const testRun = randomUUID().slice(0, 8)

  // 1. Test public photo signed upload (PNG)
  const photoSigned = createSignedUpload({
    folder: 'seatgo/test/public/profile_photo',
    publicId: `photo-${testRun}`,
    resourceType: 'image',
    type: 'upload',
  })
  const photoUploaded = await uploadWithSignedParams(photoSigned, TINY_PNG, 'test.png', 'image/png')
  cleanup.push({ publicId: photoUploaded.public_id, resourceType: 'image', deliveryType: 'upload' })

  const photoMeta = await getResource(photoUploaded.public_id, 'image', 'upload')
  const photoHead = await fetchLeadingBytes(photoMeta.secureUrl, 16)
  const photoType = detectFileSignature(photoHead)
  if (photoType?.mimeType !== 'image/png') {
    throw new Error(`Unexpected photo magic bytes: ${JSON.stringify(photoType)}`)
  }
  console.log(`PASS [public photo]: uploaded ${photoMeta.publicId} (${photoMeta.bytes} bytes, ${photoType.mimeType})`)

  // 2. Test private authenticated document signed upload (PDF)
  const docSigned = createSignedUpload({
    folder: 'seatgo/test/private/driving_licence',
    publicId: `licence-${testRun}`,
    resourceType: 'raw',
    type: 'authenticated',
  })
  const docUploaded = await uploadWithSignedParams(docSigned, TINY_PDF, 'licence.pdf', 'application/pdf')
  cleanup.push({ publicId: docUploaded.public_id, resourceType: 'raw', deliveryType: 'authenticated' })

  const docMeta = await getResource(docUploaded.public_id, 'raw', 'authenticated')
  const dl = createSignedDownloadUrl({
    publicId: docMeta.publicId,
    resourceType: 'raw',
    format: docMeta.format || 'pdf',
    ttlSeconds: 60,
  })
  const docHead = await fetchLeadingBytes(dl.url, 16)
  const docType = detectFileSignature(docHead)
  if (docType?.mimeType !== 'application/pdf') {
    throw new Error(`Unexpected document magic bytes: ${JSON.stringify(docType)}`)
  }
  console.log(`PASS [private doc]: uploaded ${docMeta.publicId} (${docMeta.bytes} bytes, ${docType.mimeType}), signed URL verified`)

  // 3. Cleanup
  for (const item of cleanup) {
    await destroyAsset(item.publicId, item.resourceType, item.deliveryType)
    console.log(`PASS [cleanup]: deleted ${item.publicId}`)
  }
  cleanup.length = 0

  console.log('ALL LIVE CLOUDINARY INTEGRATION CHECKS PASSED.')
} catch (error) {
  console.error('LIVE CLOUDINARY TEST FAILED:', error instanceof Error ? error.message : error)
  process.exitCode = 1
} finally {
  for (const item of cleanup) {
    await destroyAsset(item.publicId, item.resourceType, item.deliveryType).catch(() => undefined)
  }
}
