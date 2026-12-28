import { Schema, model, type HydratedDocument, type Types } from 'mongoose'
import { placePointSchema, type PlacePoint } from './geo.js'

export const LUGGAGE_OPTIONS = ['none', 'small', 'medium', 'large'] as const
export const RIDE_STATUSES = ['scheduled', 'active', 'completed', 'cancelled'] as const

export interface VehicleSnapshot {
  model: string
  type: string
  registration: string
  colour: string
  seats: number
}

export interface Ride {
  driver: Types.ObjectId
  vehicle: Types.ObjectId
  /** Copied when the ride is posted, so later vehicle edits do not rewrite history. */
  vehicleSnapshot: VehicleSnapshot
  origin: PlacePoint
  destination: PlacePoint
  stops: PlacePoint[]
  departureAt: Date
  arrivalAt: Date
  distanceKm: number
  durationMin: number
  totalSeats: number
  offeredSeats: number
  /** Seats in accepted bookings. */
  bookedSeats: number
  farePerSeat: number
  luggage: (typeof LUGGAGE_OPTIONS)[number]
  instructions: string
  status: (typeof RIDE_STATUSES)[number]
  /** Raised by every booking change, so that concurrent changes conflict and are retried. */
  revision: number
  createdAt: Date
}

const rideSchema = new Schema<Ride>(
  {
    driver: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    vehicle: { type: Schema.Types.ObjectId, ref: 'Vehicle', required: true },
    vehicleSnapshot: {
      type: new Schema<VehicleSnapshot>(
        {
          model: { type: String, required: true },
          type: { type: String, required: true },
          registration: { type: String, required: true },
          colour: { type: String, required: true },
          seats: { type: Number, required: true },
        },
        { _id: false },
      ),
      required: true,
    },
    origin: { type: placePointSchema, required: true },
    destination: { type: placePointSchema, required: true },
    stops: { type: [placePointSchema], default: [] },
    departureAt: { type: Date, required: true },
    arrivalAt: { type: Date, required: true },
    distanceKm: { type: Number, required: true, min: 0 },
    durationMin: { type: Number, required: true, min: 0 },
    totalSeats: { type: Number, required: true, min: 1, max: 12 },
    offeredSeats: { type: Number, required: true, min: 1, max: 12 },
    bookedSeats: { type: Number, default: 0, min: 0 },
    farePerSeat: { type: Number, required: true, min: 10, max: 5000 },
    luggage: { type: String, enum: LUGGAGE_OPTIONS, default: 'small' },
    instructions: { type: String, default: '', maxlength: 300 },
    status: { type: String, enum: RIDE_STATUSES, default: 'scheduled', required: true },
    revision: { type: Number, default: 0 },
  },
  { timestamps: true },
)

rideSchema.index({ 'origin.location': '2dsphere' })
rideSchema.index({ 'destination.location': '2dsphere' })
rideSchema.index({ status: 1, 'origin.place': 1, 'destination.place': 1, departureAt: 1 })
rideSchema.index({ driver: 1, departureAt: -1 })
// A driver can only be on one ride at a time.
rideSchema.index(
  { driver: 1 },
  { name: 'one_active_ride', unique: true, partialFilterExpression: { status: 'active' } },
)

export type RideDocument = HydratedDocument<Ride>
export const RideModel = model<Ride>('Ride', rideSchema)
