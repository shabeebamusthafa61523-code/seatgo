import { Schema, model, type HydratedDocument, type Types } from 'mongoose'
import { DISTRICTS, type District } from '../data/goods.js'
import { PLACE_IDS, type PlaceId } from '../data/places.js'
import { VERIFICATION_STATUSES, type VerificationStatus } from './DriverProfile.js'

/**
 * A driver's goods transport side. Separate from DriverProfile, whose verification needs a
 * passenger vehicle. The licence itself stays there, as the driver has only one.
 */
export interface GoodsProviderProfile {
  user: Types.ObjectId
  operatingPlaces: PlaceId[]
  operatingDistricts: District[]
  isAvailable: boolean
  verificationStatus: VerificationStatus
  verificationNote?: string
  /** The licence that was checked. A different one on the driver profile ends the approval. */
  verifiedLicence?: string
  verifiedAt?: Date
  verifiedBy?: Types.ObjectId
  isSuspended: boolean
  suspensionReason?: string
  jobsCompleted: number
  /** Raised whenever the provider takes a job, so that a suspension at that moment conflicts. */
  revision: number
  updatedAt: Date
}

const goodsProviderProfileSchema = new Schema<GoodsProviderProfile>(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
    operatingPlaces: { type: [{ type: String, enum: PLACE_IDS }], default: [] },
    operatingDistricts: { type: [{ type: String, enum: DISTRICTS }], default: [] },
    isAvailable: { type: Boolean, default: false, required: true },
    // Only an admin can move this to "verified".
    verificationStatus: {
      type: String,
      enum: VERIFICATION_STATUSES,
      default: 'unverified',
      required: true,
    },
    verificationNote: String,
    verifiedLicence: String,
    verifiedAt: Date,
    verifiedBy: { type: Schema.Types.ObjectId, ref: 'User' },
    isSuspended: { type: Boolean, default: false, required: true },
    suspensionReason: String,
    jobsCompleted: { type: Number, default: 0, min: 0 },
    revision: { type: Number, default: 0 },
  },
  { timestamps: true },
)

goodsProviderProfileSchema.index({ verificationStatus: 1, isSuspended: 1, updatedAt: 1 })

export type GoodsProviderProfileDocument = HydratedDocument<GoodsProviderProfile>
export const GoodsProviderProfileModel = model<GoodsProviderProfile>(
  'GoodsProviderProfile',
  goodsProviderProfileSchema,
)
