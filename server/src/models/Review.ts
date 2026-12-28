import { Schema, model, type Types } from 'mongoose'

export interface Review {
  booking: Types.ObjectId
  ride: Types.ObjectId
  passenger: Types.ObjectId
  driver: Types.ObjectId
  rating: number
  comment: string
  createdAt: Date
}

const reviewSchema = new Schema<Review>(
  {
    // One review per booking.
    booking: { type: Schema.Types.ObjectId, ref: 'Booking', required: true, unique: true },
    ride: { type: Schema.Types.ObjectId, ref: 'Ride', required: true },
    passenger: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    driver: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    rating: { type: Number, required: true, min: 1, max: 5 },
    comment: { type: String, default: '', trim: true, maxlength: 500 },
  },
  { timestamps: true },
)

reviewSchema.index({ driver: 1, createdAt: -1 })

export const ReviewModel = model<Review>('Review', reviewSchema)
