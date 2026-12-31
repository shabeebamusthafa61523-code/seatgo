import { Schema, model, type HydratedDocument, type Types } from 'mongoose'
import {
  SERVICE_VERIFICATION_STATUSES,
  type ServiceVerificationStatus,
} from './AssistanceProviderProfile.js'

export interface RenterVerification {
  user: Types.ObjectId
  identity: Record<string, string>
  status: ServiceVerificationStatus
  rejectionReason?: string
  submittedAt?: Date
  decidedAt?: Date
  createdAt: Date
  updatedAt: Date
}

const renterVerificationSchema = new Schema<RenterVerification>(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
    identity: { type: Schema.Types.Mixed, default: {} },
    status: {
      type: String,
      enum: SERVICE_VERIFICATION_STATUSES,
      default: 'unverified',
    },
    rejectionReason: String,
    submittedAt: Date,
    decidedAt: Date,
  },
  { timestamps: true },
)

export type RenterVerificationDocument = HydratedDocument<RenterVerification>
export const RenterVerificationModel = model<RenterVerification>(
  'RenterVerification',
  renterVerificationSchema,
)
