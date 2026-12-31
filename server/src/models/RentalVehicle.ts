import { Schema, model, type HydratedDocument, type Types } from 'mongoose'

export const RENTAL_VEHICLE_STATUSES = [
  'draft',
  'pending',
  'approved',
  'paused',
  'rejected',
  'suspended',
] as const
export type RentalVehicleStatus = (typeof RENTAL_VEHICLE_STATUSES)[number]

export interface RentalRates {
  hourly?: number
  daily?: number
  weekly?: number
  includedKmPerDay: number
  extraKmRate: number
  extraHourRate: number
  deposit: number
  fuelPolicy: string
  tollPolicy: string
}

export interface RentalVehicle {
  operator: Types.ObjectId
  owner: Types.ObjectId
  name: string
  description?: string
  categoryKey: string
  registration: string
  isCommercial: boolean
  year: number
  seats: number
  luggage: number
  hasAc: boolean
  transmission: 'manual' | 'automatic'
  fuel: 'petrol' | 'diesel' | 'cng' | 'electric' | 'hybrid'
  /** Whether a chauffeur is included. Self-drive (false) requires selfDriveEnabled in RentalSettings. */
  hasChauffeur: boolean
  photoIds: Types.ObjectId[]
  rates?: RentalRates
  revision: number
  /** Incremented inside booking/block transactions to prevent snapshot write-skew double bookings. */
  calendarVersion: number
  status: RentalVehicleStatus
  rejectionReason?: string
  suspensionReason?: string
  ratingAverage: number
  ratingCount: number
  decidedAt?: Date
  createdAt: Date
  updatedAt: Date
}

const ratesSchema = new Schema<RentalRates>(
  {
    hourly: { type: Number, min: 0 },
    daily: { type: Number, min: 0 },
    weekly: { type: Number, min: 0 },
    includedKmPerDay: { type: Number, default: 250, min: 0 },
    extraKmRate: { type: Number, default: 12, min: 0 },
    extraHourRate: { type: Number, default: 150, min: 0 },
    deposit: { type: Number, default: 0, min: 0 },
    fuelPolicy: { type: String, default: 'Excluded — billed as per actuals', maxlength: 200 },
    tollPolicy: { type: String, default: 'Tolls and parking paid by customer', maxlength: 200 },
  },
  { _id: false },
)

const rentalVehicleSchema = new Schema<RentalVehicle>(
  {
    operator: { type: Schema.Types.ObjectId, ref: 'RentalOperatorProfile', required: true },
    owner: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    name: { type: String, required: true, trim: true, maxlength: 100 },
    description: { type: String, trim: true, maxlength: 600 },
    categoryKey: { type: String, required: true, trim: true, lowercase: true },
    registration: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      uppercase: true,
      maxlength: 20,
    },
    isCommercial: { type: Boolean, required: true, default: true },
    year: { type: Number, required: true, min: 1995, max: 2035 },
    seats: { type: Number, required: true, min: 2, max: 60 },
    luggage: { type: Number, required: true, min: 0, max: 40 },
    hasAc: { type: Boolean, default: true },
    transmission: { type: String, enum: ['manual', 'automatic'], default: 'manual' },
    fuel: {
      type: String,
      enum: ['petrol', 'diesel', 'cng', 'electric', 'hybrid'],
      default: 'diesel',
    },
    hasChauffeur: { type: Boolean, required: true, default: true },
    photoIds: { type: [Schema.Types.ObjectId], ref: 'StoredFile', default: [] },
    rates: { type: ratesSchema },
    revision: { type: Number, default: 1, min: 1 },
    calendarVersion: { type: Number, default: 0, min: 0 },
    status: { type: String, enum: RENTAL_VEHICLE_STATUSES, default: 'draft' },
    rejectionReason: String,
    suspensionReason: String,
    ratingAverage: { type: Number, default: 0, min: 0, max: 5 },
    ratingCount: { type: Number, default: 0, min: 0 },
    decidedAt: Date,
  },
  { timestamps: true },
)

rentalVehicleSchema.index({ operator: 1, status: 1 })
rentalVehicleSchema.index({ categoryKey: 1, status: 1, seats: 1 })

export type RentalVehicleDocument = HydratedDocument<RentalVehicle>
export const RentalVehicleModel = model<RentalVehicle>('RentalVehicle', rentalVehicleSchema)
