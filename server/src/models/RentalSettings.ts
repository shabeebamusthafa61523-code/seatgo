import { Schema, model, type HydratedDocument } from 'mongoose'

export interface RentalSettings {
  key: string
  minNoticeHours: number
  maxDurationDays: number
  gapMinutes: number
  paymentMinutes: number
  quoteTtlMinutes: number
  claimWindowHours: number
  commissionPercent: number
  cancellationFeePercent: number
  freeCancelHours: number
  requiredOperatorDocuments: string[]
  requiredVehicleDocuments: string[]
  requiredRenterDocuments: string[]
  renterIdentityFields: string[]
  termsVersion: string
  termsRules: string[]
  selfDriveEnabled: boolean
  updatedAt: Date
}

export const DEFAULT_RENTAL_SETTINGS = {
  key: 'default',
  minNoticeHours: 2,
  maxDurationDays: 30,
  gapMinutes: 60,
  paymentMinutes: 15,
  quoteTtlMinutes: 15,
  claimWindowHours: 24,
  commissionPercent: 10,
  cancellationFeePercent: 15,
  freeCancelHours: 24,
  requiredOperatorDocuments: ['id_proof', 'business_licence'],
  requiredVehicleDocuments: ['rc', 'insurance', 'permit'],
  requiredRenterDocuments: [],
  renterIdentityFields: [],
  termsVersion: 'v1',
  termsRules: [
    'Chauffeur-driven rentals only. Self-drive is not permitted unless enabled by SeatGo.',
    'Keep the vehicle clean and follow all local traffic and safety laws.',
    'Security deposit is kept separate from rent and returned after inspection.',
  ],
  selfDriveEnabled: false,
} as const

const rentalSettingsSchema = new Schema<RentalSettings>(
  {
    key: { type: String, required: true, unique: true, default: 'default' },
    minNoticeHours: { type: Number, default: 2, min: 0, max: 168 },
    maxDurationDays: { type: Number, default: 30, min: 1, max: 90 },
    gapMinutes: { type: Number, default: 60, min: 0, max: 720 },
    paymentMinutes: { type: Number, default: 15, min: 5, max: 120 },
    quoteTtlMinutes: { type: Number, default: 15, min: 5, max: 120 },
    claimWindowHours: { type: Number, default: 24, min: 1, max: 168 },
    commissionPercent: { type: Number, default: 10, min: 0, max: 100 },
    cancellationFeePercent: { type: Number, default: 15, min: 0, max: 100 },
    freeCancelHours: { type: Number, default: 24, min: 0, max: 168 },
    requiredOperatorDocuments: { type: [String], default: ['id_proof', 'business_licence'] },
    requiredVehicleDocuments: { type: [String], default: ['rc', 'insurance', 'permit'] },
    requiredRenterDocuments: { type: [String], default: [] },
    renterIdentityFields: { type: [String], default: [] },
    termsVersion: { type: String, default: 'v1' },
    termsRules: {
      type: [String],
      default: [...DEFAULT_RENTAL_SETTINGS.termsRules],
    },
    selfDriveEnabled: { type: Boolean, default: false },
  },
  { timestamps: true },
)

export type RentalSettingsDocument = HydratedDocument<RentalSettings>
export const RentalSettingsModel = model<RentalSettings>('RentalSettings', rentalSettingsSchema)
