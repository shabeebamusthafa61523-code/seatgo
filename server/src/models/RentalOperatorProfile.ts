import { Schema, model, type HydratedDocument, type Types } from 'mongoose'
import {
  SERVICE_VERIFICATION_STATUSES,
  type ServiceVerificationStatus,
} from './AssistanceProviderProfile.js'

export interface RentalOperatorProfile {
  user: Types.ObjectId
  operatorType: 'individual' | 'business'
  businessName?: string
  contactName: string
  phone: string
  address: string
  about?: string
  areas: string[]
  verificationStatus: ServiceVerificationStatus
  rejectionReason?: string
  submittedAt?: Date
  verifiedAt?: Date
  isSuspended: boolean
  suspensionReason?: string
  suspendedAt?: Date
  completedBookings: number
  cancelledBookings: number
  ratingAverage: number
  ratingCount: number
  createdAt: Date
  updatedAt: Date
}

const rentalOperatorProfileSchema = new Schema<RentalOperatorProfile>(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
    operatorType: { type: String, enum: ['individual', 'business'], default: 'individual' },
    businessName: { type: String, trim: true, maxlength: 100 },
    contactName: { type: String, required: true, trim: true, maxlength: 80 },
    phone: { type: String, required: true, trim: true, maxlength: 20 },
    address: { type: String, required: true, trim: true, maxlength: 300 },
    about: { type: String, trim: true, maxlength: 500 },
    areas: {
      type: [String],
      required: true,
      validate: [(v: string[]) => v.length >= 1 && v.length <= 20, 'Specify 1 to 20 service areas'],
    },
    verificationStatus: {
      type: String,
      enum: SERVICE_VERIFICATION_STATUSES,
      default: 'unverified',
    },
    rejectionReason: String,
    submittedAt: Date,
    verifiedAt: Date,
    isSuspended: { type: Boolean, default: false },
    suspensionReason: String,
    suspendedAt: Date,
    completedBookings: { type: Number, default: 0, min: 0 },
    cancelledBookings: { type: Number, default: 0, min: 0 },
    ratingAverage: { type: Number, default: 0, min: 0, max: 5 },
    ratingCount: { type: Number, default: 0, min: 0 },
  },
  { timestamps: true },
)

rentalOperatorProfileSchema.index({ verificationStatus: 1, submittedAt: 1 })

export type RentalOperatorProfileDocument = HydratedDocument<RentalOperatorProfile>
export const RentalOperatorProfileModel = model<RentalOperatorProfile>(
  'RentalOperatorProfile',
  rentalOperatorProfileSchema,
)
