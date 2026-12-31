import { Schema, model, type HydratedDocument } from 'mongoose'

export const VEHICLE_KINDS = [
  'two_wheeler',
  'auto',
  'car',
  'suv',
  'van',
  'bus',
  'truck',
] as const
export type VehicleKind = (typeof VEHICLE_KINDS)[number]

/** Services held back until legally approved. API refuses to create, activate, or accept requests for these. */
export const BLOCKED_ASSISTANCE_SERVICES: ReadonlySet<string> = new Set(['fuel_delivery'])

export interface AssistanceServiceType {
  key: string
  name: string
  description: string
  vehicleKinds: VehicleKind[]
  needsDestination: boolean
  /** Minimum call-out fee in whole rupees. Omitted when the service is quote-only. */
  callOutCharge?: number
  /** Optional per-km rate in whole rupees (for towing/distance services). */
  perKmRate?: number
  /** Whether the service requires a verified tow-capable vehicle. */
  requiresTow: boolean
  isActive: boolean
  createdAt: Date
  updatedAt: Date
}

const assistanceServiceTypeSchema = new Schema<AssistanceServiceType>(
  {
    key: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      lowercase: true,
      match: /^[a-z][a-z0-9_]{1,40}$/,
    },
    name: { type: String, required: true, trim: true, maxlength: 80 },
    description: { type: String, required: true, trim: true, maxlength: 400 },
    vehicleKinds: {
      type: [{ type: String, enum: VEHICLE_KINDS }],
      required: true,
      validate: [(v: string[]) => v.length > 0, 'At least one vehicle kind is required'],
    },
    needsDestination: { type: Boolean, default: false },
    callOutCharge: { type: Number, min: 0 },
    perKmRate: { type: Number, min: 0 },
    requiresTow: { type: Boolean, default: false },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true },
)

export type AssistanceServiceTypeDocument = HydratedDocument<AssistanceServiceType>
export const AssistanceServiceTypeModel = model<AssistanceServiceType>(
  'AssistanceServiceType',
  assistanceServiceTypeSchema,
)
