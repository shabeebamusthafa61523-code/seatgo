import { Schema, model, type HydratedDocument, type Types } from 'mongoose'

/** The largest number of passenger seats for each type. Matches VEHICLE_SEATS in the client. */
export const MAX_SEATS = { Hatchback: 4, Sedan: 4, SUV: 7, MUV: 7, Van: 12 } as const
export type VehicleType = keyof typeof MAX_SEATS
export const VEHICLE_TYPES = Object.keys(MAX_SEATS) as VehicleType[]

export interface Vehicle {
  driver: Types.ObjectId
  // Not "type" and "model": both have special meanings in Mongoose.
  vehicleType: VehicleType
  vehicleModel: string
  registration: string
  colour: string
  capacity: number
  photos: string[]
  /** True once an admin has approved the registration document for this number plate. */
  isApproved: boolean
}

const vehicleSchema = new Schema<Vehicle>(
  {
    driver: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    vehicleType: { type: String, enum: VEHICLE_TYPES, required: true },
    vehicleModel: { type: String, required: true, trim: true, maxlength: 40 },
    registration: { type: String, required: true },
    colour: { type: String, required: true, trim: true, maxlength: 20 },
    capacity: { type: Number, required: true, min: 1, max: 12 },
    photos: { type: [String], default: [] },
    isApproved: { type: Boolean, default: false },
  },
  { timestamps: true },
)

// Drivers may share a taxi, so a number plate is unique per driver rather than overall.
vehicleSchema.index({ driver: 1, registration: 1 }, { unique: true })

export type VehicleDocument = HydratedDocument<Vehicle>
export const VehicleModel = model<Vehicle>('Vehicle', vehicleSchema)
