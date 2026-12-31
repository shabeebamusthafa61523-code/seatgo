import { Schema, model, type HydratedDocument, type Types } from 'mongoose'

export const COMPLAINT_CATEGORIES = [
  'safety',
  'behaviour',
  'vehicle',
  'fare',
  'goods_damage',
  'delivery',
  'damage',
  'service',
  'other',
] as const
export const COMPLAINT_STATUSES = ['open', 'in_review', 'resolved', 'dismissed'] as const

/** Used by goods transport, assistance and rental. Endpoints for rides come with the support phase. */
export interface Complaint {
  reporter: Types.ObjectId
  against?: Types.ObjectId
  booking?: Types.ObjectId
  goodsBooking?: Types.ObjectId
  assistanceRequest?: Types.ObjectId
  rentalBooking?: Types.ObjectId
  category: (typeof COMPLAINT_CATEGORIES)[number]
  description: string
  status: (typeof COMPLAINT_STATUSES)[number]
  resolution?: string
  handledBy?: Types.ObjectId
  createdAt: Date
}

const complaintSchema = new Schema<Complaint>(
  {
    reporter: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    against: { type: Schema.Types.ObjectId, ref: 'User' },
    booking: { type: Schema.Types.ObjectId, ref: 'Booking' },
    goodsBooking: { type: Schema.Types.ObjectId, ref: 'GoodsBooking' },
    assistanceRequest: { type: Schema.Types.ObjectId, ref: 'AssistanceRequest' },
    rentalBooking: { type: Schema.Types.ObjectId, ref: 'RentalBooking' },
    category: {
      type: String,
      enum: COMPLAINT_CATEGORIES,
      required: true,
    },
    description: { type: String, required: true, trim: true, maxlength: 2000 },
    status: { type: String, enum: COMPLAINT_STATUSES, default: 'open' },
    resolution: { type: String, maxlength: 2000 },
    handledBy: { type: Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true },
)

complaintSchema.index({ status: 1, createdAt: 1 })
complaintSchema.index({ reporter: 1, createdAt: -1 })
complaintSchema.index({ against: 1, createdAt: -1 })
// One unfinished complaint per person and goods booking.
complaintSchema.index(
  { goodsBooking: 1, reporter: 1 },
  {
    name: 'one_open_goods_complaint',
    unique: true,
    partialFilterExpression: {
      goodsBooking: { $exists: true },
      status: { $in: ['open', 'in_review'] },
    },
  },
)
complaintSchema.index(
  { assistanceRequest: 1, reporter: 1 },
  {
    name: 'one_open_assistance_complaint',
    unique: true,
    partialFilterExpression: {
      assistanceRequest: { $exists: true },
      status: { $in: ['open', 'in_review'] },
    },
  },
)
complaintSchema.index(
  { rentalBooking: 1, reporter: 1 },
  {
    name: 'one_open_rental_complaint',
    unique: true,
    partialFilterExpression: {
      rentalBooking: { $exists: true },
      status: { $in: ['open', 'in_review'] },
    },
  },
)

export type ComplaintDocument = HydratedDocument<Complaint>
export const ComplaintModel = model<Complaint>('Complaint', complaintSchema)
