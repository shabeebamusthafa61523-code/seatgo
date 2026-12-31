import { Schema, model, type HydratedDocument, type Types } from 'mongoose'

export const ASSISTANCE_VEHICLE_STATUSES = ['pending', 'approved', 'rejected'] as const
export type AssistanceVehicleStatus = (typeof ASSISTANCE_VEHICLE_STATUSES)[number]

export interface AssistanceVehicle {
  provider: Types.ObjectId
  owner: Types.ObjectId
  label: string
  registration: string
  kind: string
  canTow: boolean
  towCapacityKg?: number
  equipment: string[]
  revision: number
  status: AssistanceVehicleStatus
  rejectionReason?: string
  decidedAt?: Date
  createdAt: Date
  updatedAt: Date
}

const assistanceVehicleSchema = new Schema<AssistanceVehicle>(
  {
    provider: {
      type: Schema.Types.ObjectId,
      ref: 'AssistanceProviderProfile',
      required: true,
    },
    owner: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    label: { type: String, required: true, trim: true, maxlength: 80 },
    registration: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      uppercase: true,
      maxlength: 20,
    },
    kind: { type: String, required: true, trim: true, maxlength: 40 },
    canTow: { type: Boolean, default: false },
    towCapacityKg: { type: Number, min: 1 },
    equipment: { type: [String], default: [] },
    revision: { type: Number, default: 1, min: 1 },
    status: { type: String, enum: ASSISTANCE_VEHICLE_STATUSES, default: 'pending' },
    rejectionReason: String,
    decidedAt: Date,
  },
  { timestamps: true },
)

assistanceVehicleSchema.index({ provider: 1, status: 1 })

export type AssistanceVehicleDocument = HydratedDocument<AssistanceVehicle>
export const AssistanceVehicleModel = model<AssistanceVehicle>(
  'AssistanceVehicle',
  assistanceVehicleSchema,
)
