import { Schema, model, type HydratedDocument, type Types } from 'mongoose'

export const DOCUMENT_KINDS = [
  'driving_licence',
  'vehicle_registration',
  'insurance',
  'permit',
] as const

export interface DriverDocument {
  driver: Types.ObjectId
  /** Set for documents that belong to one vehicle. */
  vehicle?: Types.ObjectId
  /** Set instead of vehicle when it is for goods transport. */
  goodsVehicle?: Types.ObjectId
  /** Reference to the private Cloudinary metadata record, when uploaded via /api/uploads. */
  file?: Types.ObjectId
  kind: (typeof DOCUMENT_KINDS)[number]
  documentNumber?: string
  expiresOn?: string
  fileUrl: string
  status: 'pending' | 'approved' | 'rejected'
  rejectionReason?: string
  reviewedBy?: Types.ObjectId
  reviewedAt?: Date
  createdAt: Date
}

const driverDocumentSchema = new Schema<DriverDocument>(
  {
    driver: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    vehicle: { type: Schema.Types.ObjectId, ref: 'Vehicle' },
    goodsVehicle: { type: Schema.Types.ObjectId, ref: 'GoodsVehicle' },
    file: { type: Schema.Types.ObjectId, ref: 'StoredFile' },
    kind: { type: String, enum: DOCUMENT_KINDS, required: true },
    documentNumber: { type: String, trim: true, maxlength: 40 },
    expiresOn: String,
    fileUrl: { type: String, required: true },
    status: { type: String, enum: ['pending', 'approved', 'rejected'], default: 'pending' },
    rejectionReason: String,
    reviewedBy: { type: Schema.Types.ObjectId, ref: 'User' },
    reviewedAt: Date,
  },
  { timestamps: true },
)

driverDocumentSchema.index({ driver: 1, kind: 1, createdAt: -1 })
driverDocumentSchema.index({ status: 1, createdAt: 1 })

export type DriverDocumentDocument = HydratedDocument<DriverDocument>
export const DriverDocumentModel = model<DriverDocument>('DriverDocument', driverDocumentSchema)
