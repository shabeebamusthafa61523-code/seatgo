import { Schema, model, type HydratedDocument, type Types } from 'mongoose'

export const FILE_PURPOSES = [
  'profile_photo',
  'vehicle_photo',
  'driving_licence',
  'vehicle_registration',
  'insurance',
  'permit',
  'goods_photo',
  'delivery_proof',
  'assistance_photo',
  'assistance_document',
  'rental_vehicle_photo',
  'rental_document',
  'condition_photo',
  'damage_photo',
  'renter_identity',
] as const
export type FilePurpose = (typeof FILE_PURPOSES)[number]

export const PRIVATE_PURPOSES: ReadonlySet<FilePurpose> = new Set([
  'driving_licence',
  'vehicle_registration',
  'insurance',
  'permit',
  'goods_photo',
  'delivery_proof',
  'assistance_photo',
  'assistance_document',
  'rental_document',
  'condition_photo',
  'damage_photo',
  'renter_identity',
])

/** Images only, with the smaller size limit. Separate from who may see them. */
export const PHOTO_PURPOSES: ReadonlySet<FilePurpose> = new Set([
  'profile_photo',
  'vehicle_photo',
  'goods_photo',
  'delivery_proof',
  'assistance_photo',
  'rental_vehicle_photo',
  'condition_photo',
  'damage_photo',
])

export const FILE_STATUSES = ['active', 'deleted'] as const
export type FileStatus = (typeof FILE_STATUSES)[number]

export interface StoredFile {
  owner: Types.ObjectId
  vehicle?: Types.ObjectId
  purpose: FilePurpose
  visibility: 'public' | 'private'
  provider: 'cloudinary'
  publicId: string
  resourceType: 'image' | 'raw'
  deliveryType: 'upload' | 'authenticated'
  format: string
  mimeType: string
  bytes: number
  originalName: string
  /** Populated only for public photos. Verification documents never expose a permanent URL. */
  secureUrl?: string
  status: FileStatus
  retentionDays?: number
  retainUntil?: Date
  /** Prevents retention purge from deleting active approvals or dispute evidence. */
  holdReason?: string
  deletedAt?: Date
  createdAt: Date
  updatedAt: Date
}

const storedFileSchema = new Schema<StoredFile>(
  {
    owner: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    vehicle: { type: Schema.Types.ObjectId, ref: 'Vehicle' },
    purpose: { type: String, enum: FILE_PURPOSES, required: true },
    visibility: { type: String, enum: ['public', 'private'], required: true },
    provider: { type: String, enum: ['cloudinary'], default: 'cloudinary', required: true },
    publicId: { type: String, required: true, unique: true },
    resourceType: { type: String, enum: ['image', 'raw'], required: true },
    deliveryType: { type: String, enum: ['upload', 'authenticated'], required: true },
    format: { type: String, required: true },
    mimeType: { type: String, required: true },
    bytes: { type: Number, required: true, min: 1 },
    originalName: { type: String, required: true, trim: true, maxlength: 160 },
    secureUrl: String,
    status: { type: String, enum: FILE_STATUSES, default: 'active', required: true },
    retentionDays: { type: Number, min: 1 },
    retainUntil: Date,
    holdReason: { type: String, trim: true, maxlength: 200 },
    deletedAt: Date,
  },
  { timestamps: true },
)

storedFileSchema.index({ owner: 1, purpose: 1, createdAt: -1 })
storedFileSchema.index({ visibility: 1, status: 1, retainUntil: 1 })

export type StoredFileDocument = HydratedDocument<StoredFile>
export const StoredFileModel = model<StoredFile>('StoredFile', storedFileSchema)
