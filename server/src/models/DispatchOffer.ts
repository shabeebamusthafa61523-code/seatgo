import { Schema, model, type HydratedDocument, type Types } from 'mongoose'

export const OFFER_STATUSES = [
  'open',
  'accepted',
  'declined',
  'withdrawn',
  'expired',
] as const
export type OfferStatus = (typeof OFFER_STATUSES)[number]

export interface DispatchOffer {
  request: Types.ObjectId
  requestCode: string
  provider: Types.ObjectId
  providerUser: Types.ObjectId
  wave: number
  distanceKm: number
  status: OfferStatus
  expiresAt: Date
  answeredAt?: Date
  createdAt: Date
  updatedAt: Date
}

const dispatchOfferSchema = new Schema<DispatchOffer>(
  {
    request: { type: Schema.Types.ObjectId, ref: 'AssistanceRequest', required: true },
    requestCode: { type: String, required: true },
    provider: {
      type: Schema.Types.ObjectId,
      ref: 'AssistanceProviderProfile',
      required: true,
    },
    providerUser: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    wave: { type: Number, required: true, min: 1 },
    distanceKm: { type: Number, required: true, min: 0 },
    status: { type: String, enum: OFFER_STATUSES, default: 'open' },
    expiresAt: { type: Date, required: true },
    answeredAt: Date,
  },
  { timestamps: true },
)

dispatchOfferSchema.index({ request: 1, provider: 1, wave: 1 }, { unique: true })
dispatchOfferSchema.index({ provider: 1, status: 1, expiresAt: 1 })
dispatchOfferSchema.index({ request: 1, wave: 1, status: 1 })

export type DispatchOfferDocument = HydratedDocument<DispatchOffer>
export const DispatchOfferModel = model<DispatchOffer>('DispatchOffer', dispatchOfferSchema)
