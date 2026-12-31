import { Schema, model, type HydratedDocument, type Types } from 'mongoose'

export const SERVICE_DOC_STATUSES = ['pending', 'approved', 'rejected'] as const
export type ServiceDocStatus = (typeof SERVICE_DOC_STATUSES)[number]

/** Shared verification document record for assistance and rental providers/vehicles. */
export interface ServiceDocument {
  service: 'assistance' | 'rental'
  owner: Types.ObjectId
  provider: Types.ObjectId
  vehicle?: Types.ObjectId
  kind: string
  file: Types.ObjectId
  fileName: string
  expiresOn?: string
  status: ServiceDocStatus
  rejectionReason?: string
  decidedBy?: Types.ObjectId
  decidedAt?: Date
  createdAt: Date
  updatedAt: Date
}

const serviceDocumentSchema = new Schema<ServiceDocument>(
  {
    service: { type: String, enum: ['assistance', 'rental'], required: true },
    owner: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    provider: { type: Schema.Types.ObjectId, required: true },
    vehicle: { type: Schema.Types.ObjectId },
    kind: { type: String, required: true, trim: true, maxlength: 60 },
    file: { type: Schema.Types.ObjectId, ref: 'StoredFile', required: true },
    fileName: { type: String, required: true, trim: true, maxlength: 160 },
    expiresOn: { type: String, match: /^\d{4}-\d{2}-\d{2}$/ },
    status: { type: String, enum: SERVICE_DOC_STATUSES, default: 'pending' },
    rejectionReason: String,
    decidedBy: { type: Schema.Types.ObjectId, ref: 'User' },
    decidedAt: Date,
  },
  { timestamps: true },
)

serviceDocumentSchema.index({ service: 1, provider: 1, vehicle: 1, kind: 1 })
serviceDocumentSchema.index({ service: 1, status: 1, expiresOn: 1 })

export type ServiceDocumentRecord = HydratedDocument<ServiceDocument>
export const ServiceDocumentModel = model<ServiceDocument>('ServiceDocument', serviceDocumentSchema)
