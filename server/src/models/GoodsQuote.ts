import { Schema, model, type HydratedDocument, type Types } from 'mongoose'

export const GOODS_QUOTE_STATUSES = [
  'active',
  'withdrawn',
  'selected',
  'not_selected',
  'closed',
] as const
export type GoodsQuoteStatus = (typeof GOODS_QUOTE_STATUSES)[number]

export interface GoodsQuote {
  booking: Types.ObjectId
  driver: Types.ObjectId
  vehicle: Types.ObjectId
  /** Rupees. */
  vehicleFare: number
  loadingCharge: number
  unloadingCharge: number
  total: number
  note: string
  /** Checked whenever the quote is used. Nothing changes the status when the time passes. */
  expiresAt: Date
  status: GoodsQuoteStatus
  createdAt: Date
}

const money = { type: Number, min: 0, required: true }

const goodsQuoteSchema = new Schema<GoodsQuote>(
  {
    booking: { type: Schema.Types.ObjectId, ref: 'GoodsBooking', required: true },
    driver: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    vehicle: { type: Schema.Types.ObjectId, ref: 'GoodsVehicle', required: true },
    vehicleFare: money,
    loadingCharge: money,
    unloadingCharge: money,
    total: money,
    note: { type: String, default: '', trim: true, maxlength: 300 },
    expiresAt: { type: Date, required: true },
    status: { type: String, enum: GOODS_QUOTE_STATUSES, default: 'active', required: true },
  },
  { timestamps: true },
)

goodsQuoteSchema.index({ booking: 1, status: 1, total: 1 })
goodsQuoteSchema.index({ driver: 1, createdAt: -1 })
// A driver has one live quote for each booking.
goodsQuoteSchema.index(
  { booking: 1, driver: 1 },
  { name: 'one_active_quote', unique: true, partialFilterExpression: { status: 'active' } },
)

export type GoodsQuoteDocument = HydratedDocument<GoodsQuote>
export const GoodsQuoteModel = model<GoodsQuote>('GoodsQuote', goodsQuoteSchema)
