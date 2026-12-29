import { Schema, model, type HydratedDocument, type Types } from 'mongoose'

export const BOOKING_STATUSES = [
  'requested',
  'confirmed',
  'rejected',
  'completed',
  'cancelled',
] as const
export type BookingStatus = (typeof BOOKING_STATUSES)[number]

export interface Booking {
  /** Public booking ID, such as SG4K7P2M. */
  code: string
  ride: Types.ObjectId
  passenger: Types.ObjectId
  driver: Types.ObjectId
  /** Copied from the account when booking. */
  contact: { name: string; phone: string }
  seats: number
  pickup: string
  dropoff: string
  farePerSeat: number
  totalFare: number
  status: BookingStatus
  cancelledBy?: 'passenger' | 'driver' | 'admin'
  createdAt: Date
  updatedAt: Date
}

const bookingSchema = new Schema<Booking>(
  {
    code: { type: String, required: true, unique: true },
    ride: { type: Schema.Types.ObjectId, ref: 'Ride', required: true },
    passenger: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    driver: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    contact: {
      name: { type: String, required: true },
      phone: { type: String, required: true },
    },
    seats: { type: Number, required: true, min: 1, max: 12 },
    pickup: { type: String, required: true },
    dropoff: { type: String, required: true },
    farePerSeat: { type: Number, required: true, min: 0 },
    totalFare: { type: Number, required: true, min: 0 },
    status: { type: String, enum: BOOKING_STATUSES, default: 'requested', required: true },
    cancelledBy: { type: String, enum: ['passenger', 'driver', 'admin'] },
  },
  { timestamps: true },
)

bookingSchema.index({ passenger: 1, createdAt: -1 })
bookingSchema.index({ driver: 1, createdAt: -1 })
bookingSchema.index({ ride: 1, status: 1 })
// One open booking per passenger and ride.
bookingSchema.index(
  { ride: 1, passenger: 1 },
  {
    name: 'one_open_booking',
    unique: true,
    partialFilterExpression: { status: { $in: ['requested', 'confirmed'] } },
  },
)

export type BookingDocument = HydratedDocument<Booking>
export const BookingModel = model<Booking>('Booking', bookingSchema)
