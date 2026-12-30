import { Schema, model, type HydratedDocument, type Types } from 'mongoose'
import { pointSchema, type GeoPoint } from './geo.js'

export const VERIFICATION_STATUSES = ['unverified', 'pending', 'verified', 'rejected'] as const
export type VerificationStatus = (typeof VERIFICATION_STATUSES)[number]

export interface Licence {
  number: string
  vehicleClass: string
  /** YYYY-MM-DD */
  expiresOn: string
}

export interface DriverProfile {
  user: Types.ObjectId
  licence?: Licence
  yearsDriving: number
  languages: string[]
  verificationStatus: VerificationStatus
  verificationNote?: string
  verifiedAt?: Date
  verifiedBy?: Types.ObjectId
  /** Last known position, for live tracking later. */
  currentLocation?: GeoPoint
  currentLocationUpdatedAt?: Date
  rating: number
  ratingCount: number
  tripsCompleted: number
  /** Raised to make two publishes by the same driver conflict instead of overlapping. */
  scheduleRevision: number
}

const driverProfileSchema = new Schema<DriverProfile>(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
    licence: {
      type: new Schema<Licence>(
        {
          number: { type: String, required: true, uppercase: true },
          vehicleClass: { type: String, required: true },
          expiresOn: { type: String, required: true },
        },
        { _id: false },
      ),
    },
    yearsDriving: { type: Number, min: 0, max: 70, default: 0 },
    languages: { type: [String], default: ['Malayalam'] },
    // Only an admin can move this to "verified".
    verificationStatus: {
      type: String,
      enum: VERIFICATION_STATUSES,
      default: 'unverified',
      required: true,
    },
    verificationNote: String,
    verifiedAt: Date,
    verifiedBy: { type: Schema.Types.ObjectId, ref: 'User' },
    currentLocation: { type: pointSchema },
    currentLocationUpdatedAt: Date,
    rating: { type: Number, min: 0, max: 5, default: 0 },
    ratingCount: { type: Number, min: 0, default: 0 },
    tripsCompleted: { type: Number, min: 0, default: 0 },
    scheduleRevision: { type: Number, default: 0 },
  },
  { timestamps: true },
)

driverProfileSchema.index({ currentLocation: '2dsphere' })
driverProfileSchema.index({ verificationStatus: 1, updatedAt: 1 })
// The same licence cannot be used by two accounts.
driverProfileSchema.index(
  { 'licence.number': 1 },
  { unique: true, partialFilterExpression: { 'licence.number': { $exists: true } } },
)

export type DriverProfileDocument = HydratedDocument<DriverProfile>
export const DriverProfileModel = model<DriverProfile>('DriverProfile', driverProfileSchema)
