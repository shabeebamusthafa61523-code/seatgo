import { Schema, model, type HydratedDocument, type Types } from 'mongoose'

export const REVIEW_SERVICES = ['goods', 'assistance', 'rental'] as const
export type ReviewService = (typeof REVIEW_SERVICES)[number]

/** Shared review model for Goods, Assistance and Rental. Taxi rides keep their existing Review model. */
export interface ServiceReview {
  service: ReviewService
  bookingId: Types.ObjectId
  bookingCode: string
  author: Types.ObjectId
  subject: Types.ObjectId
  rating: number
  tags: string[]
  comment: string
  hiddenAt?: Date
  createdAt: Date
  updatedAt: Date
}

const serviceReviewSchema = new Schema<ServiceReview>(
  {
    service: { type: String, enum: REVIEW_SERVICES, required: true },
    bookingId: { type: Schema.Types.ObjectId, required: true },
    bookingCode: { type: String, required: true, trim: true },
    author: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    subject: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    rating: { type: Number, required: true, min: 1, max: 5 },
    tags: { type: [String], default: [] },
    comment: { type: String, default: '', trim: true, maxlength: 500 },
    hiddenAt: Date,
  },
  { timestamps: true },
)

serviceReviewSchema.index({ service: 1, bookingId: 1, author: 1 }, { unique: true })
serviceReviewSchema.index({ service: 1, subject: 1, createdAt: -1 })

export type ServiceReviewDocument = HydratedDocument<ServiceReview>
export const ServiceReviewModel = model<ServiceReview>('ServiceReview', serviceReviewSchema)
