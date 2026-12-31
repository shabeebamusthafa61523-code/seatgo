import { Schema, model, type HydratedDocument, type Types } from 'mongoose'

export const GOODS_VEHICLE_STATUSES = ['pending', 'approved', 'rejected'] as const
export type GoodsVehicleStatus = (typeof GOODS_VEHICLE_STATUSES)[number]

export interface GoodsVehicle {
  driver: Types.ObjectId
  /** Key of a GoodsVehicleCategory. */
  category: string
  vehicleModel: string
  registration: string
  maxLoadKg: number
  photos: Types.ObjectId[]
  status: GoodsVehicleStatus
  rejectionReason?: string
  /** From the approved insurance document. YYYY-MM-DD */
  insuredUntil?: string
  /** Raised by every change, so an admin only ever approves the details they looked at. */
  revision: number
  createdAt: Date
}

const goodsVehicleSchema = new Schema<GoodsVehicle>(
  {
    driver: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    category: { type: String, required: true },
    vehicleModel: { type: String, required: true, trim: true, maxlength: 40 },
    registration: { type: String, required: true },
    maxLoadKg: { type: Number, required: true, min: 1 },
    photos: { type: [{ type: Schema.Types.ObjectId, ref: 'StoredFile' }], default: [] },
    status: { type: String, enum: GOODS_VEHICLE_STATUSES, default: 'pending', required: true },
    rejectionReason: String,
    insuredUntil: String,
    revision: { type: Number, default: 0, required: true },
  },
  { timestamps: true },
)

// As with taxis, drivers may share a vehicle.
goodsVehicleSchema.index({ driver: 1, registration: 1 }, { unique: true })
goodsVehicleSchema.index({ category: 1, status: 1, maxLoadKg: 1 })
goodsVehicleSchema.index({ photos: 1 })

export type GoodsVehicleDocument = HydratedDocument<GoodsVehicle>
export const GoodsVehicleModel = model<GoodsVehicle>('GoodsVehicle', goodsVehicleSchema)
