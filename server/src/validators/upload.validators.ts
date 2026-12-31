import { z } from 'zod'
import { FILE_PURPOSES, PHOTO_PURPOSES } from '../models/StoredFile.js'
import { objectId } from './common.js'

export const PHOTO_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const
export const DOCUMENT_MIME_TYPES = [...PHOTO_MIME_TYPES, 'application/pdf'] as const
export const ALLOWED_MIME_TYPES = DOCUMENT_MIME_TYPES

export const signUploadSchema = z
  .object({
    purpose: z.enum(FILE_PURPOSES),
    mimeType: z.enum(ALLOWED_MIME_TYPES),
    bytes: z.int().min(1, 'File cannot be empty').max(10 * 1024 * 1024, 'File is too large'),
    fileName: z.string().trim().min(1).max(160),
    vehicleId: objectId.optional(),
  })
  .refine(
    ({ purpose, mimeType }) =>
      PHOTO_PURPOSES.has(purpose)
        ? (PHOTO_MIME_TYPES as readonly string[]).includes(mimeType)
        : true,
    { path: ['mimeType'], message: 'Photos must be JPEG, PNG or WebP images' },
  )
  .refine(
    ({ purpose, bytes }) =>
      bytes <= (PHOTO_PURPOSES.has(purpose) ? 5 : 10) * 1024 * 1024,
    { path: ['bytes'], message: 'File exceeds the maximum allowed size' },
  )
export type SignUploadInput = z.output<typeof signUploadSchema>

export const finalizeUploadSchema = z.object({
  purpose: z.enum(FILE_PURPOSES),
  publicId: z.string().trim().min(1).max(240),
  resourceType: z.enum(['image', 'raw']),
  fileName: z.string().trim().min(1).max(160),
  vehicleId: objectId.optional(),
})
export type FinalizeUploadInput = z.output<typeof finalizeUploadSchema>

export const listUploadsQuery = z.object({
  purpose: z.enum(FILE_PURPOSES).optional(),
})
