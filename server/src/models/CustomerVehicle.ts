import { Schema, model, type HydratedDocument, type Types } from 'mongoose'
import { VEHICLE_KINDS, type VehicleKind } from './AssistanceServiceType.js'

export interface CustomerVehicle {
  owner: Types.ObjectId
  kind: VehicleKind
  model: string
  registration: string
  colour?: string
  createdAt: Date
  updatedAt: Date
}

const customerVehicleSchema = new Schema<CustomerVehicle>(
  {
    owner: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    kind: { type: String, enum: VEHICLE_KINDS, required: true },
    model: { type: String, required: true, trim: true, maxlength: 60 },
    registration: { type: String, required: true, trim: true, uppercase: true, maxlength: 20 },
    colour: { type: String, trim: true, maxlength: 30 },
  },
  { timestamps: true },
)

customerVehicleSchema.index({ owner: 1, registration: 1 }, { unique: true })

export type CustomerVehicleDocument = HydratedDocument<CustomerVehicle>
export const CustomerVehicleModel = model<CustomerVehicle>('CustomerVehicle', customerVehicleSchema)
