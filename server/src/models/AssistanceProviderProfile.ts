import { Schema, model, type HydratedDocument, type Types } from 'mongoose'

export const SERVICE_VERIFICATION_STATUSES = [
  'unverified',
  'pending',
  'verified',
  'rejected',
] as const
export type ServiceVerificationStatus = (typeof SERVICE_VERIFICATION_STATUSES)[number]

export interface SkillStatus {
  key: string
  status: ServiceVerificationStatus
  rejectionReason?: string
  decidedAt?: Date
}

export interface AssistanceProviderProfile {
  user: Types.ObjectId
  businessName?: string
  contactName: string
  phone: string
  address: string
  base: {
    landmark: string
    area?: string
    pin: { lat: number; lng: number }
  }
  radiusKm: number
  isAlwaysOpen: boolean
  openFrom?: string
  openTo?: string
  takesEmergencies: boolean
  skills: SkillStatus[]
  verificationStatus: ServiceVerificationStatus
  rejectionReason?: string
  submittedAt?: Date
  verifiedAt?: Date
  isSuspended: boolean
  suspensionReason?: string
  suspendedAt?: Date
  isOnline: boolean
  lastLocation?: {
    lat: number
    lng: number
    accuracyM: number
    updatedAt: Date
  }
  completedJobs: number
  cancelledJobs: number
  ratingAverage: number
  ratingCount: number
  createdAt: Date
  updatedAt: Date
}

const skillStatusSchema = new Schema<SkillStatus>(
  {
    key: { type: String, required: true, trim: true, lowercase: true },
    status: { type: String, enum: SERVICE_VERIFICATION_STATUSES, default: 'unverified' },
    rejectionReason: String,
    decidedAt: Date,
  },
  { _id: false },
)

const assistanceProviderProfileSchema = new Schema<AssistanceProviderProfile>(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
    businessName: { type: String, trim: true, maxlength: 100 },
    contactName: { type: String, required: true, trim: true, maxlength: 80 },
    phone: { type: String, required: true, trim: true, maxlength: 20 },
    address: { type: String, required: true, trim: true, maxlength: 300 },
    base: {
      landmark: { type: String, required: true, trim: true, maxlength: 200 },
      area: { type: String, trim: true, maxlength: 80 },
      pin: {
        lat: { type: Number, required: true, min: -90, max: 90 },
        lng: { type: Number, required: true, min: -180, max: 180 },
      },
    },
    radiusKm: { type: Number, required: true, min: 1, max: 200 },
    isAlwaysOpen: { type: Boolean, default: false },
    openFrom: { type: String, trim: true, maxlength: 5 },
    openTo: { type: String, trim: true, maxlength: 5 },
    takesEmergencies: { type: Boolean, default: true },
    skills: { type: [skillStatusSchema], default: [] },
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
    isOnline: { type: Boolean, default: false },
    lastLocation: {
      lat: Number,
      lng: Number,
      accuracyM: Number,
      updatedAt: Date,
    },
    completedJobs: { type: Number, default: 0, min: 0 },
    cancelledJobs: { type: Number, default: 0, min: 0 },
    ratingAverage: { type: Number, default: 0, min: 0, max: 5 },
    ratingCount: { type: Number, default: 0, min: 0 },
  },
  { timestamps: true },
)

assistanceProviderProfileSchema.index({ verificationStatus: 1, submittedAt: 1 })
assistanceProviderProfileSchema.index({ isOnline: 1, isSuspended: 1, verificationStatus: 1 })

export type AssistanceProviderProfileDocument = HydratedDocument<AssistanceProviderProfile>
export const AssistanceProviderProfileModel = model<AssistanceProviderProfile>(
  'AssistanceProviderProfile',
  assistanceProviderProfileSchema,
)
