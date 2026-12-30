import { Schema, model, type HydratedDocument } from 'mongoose'

/** Rupees. The vehicle's fare only: help with loading is priced separately. */
export interface GoodsPricing {
  baseFare: number
  /** Distance covered by the base fare. */
  includedKm: number
  perKm: number
  minimumFare: number
}

export interface GoodsVehicleCategory {
  /** Never changes, because vehicles and bookings refer to it. */
  key: string
  name: string
  description: string
  /** The heaviest load allowed in this category. Unset means that only the vehicle's own limit counts. */
  maxLoadKg?: number
  isActive: boolean
  sortOrder: number
  /** Unset until an admin decides. Bookings then need quotes. */
  pricing?: GoodsPricing
  loadingCharge?: number
  unloadingCharge?: number
}

const money = { type: Number, min: 0, required: true }

const goodsVehicleCategorySchema = new Schema<GoodsVehicleCategory>(
  {
    key: { type: String, required: true, unique: true, match: /^[a-z0-9]+(-[a-z0-9]+)*$/ },
    name: { type: String, required: true, trim: true, maxlength: 60 },
    description: { type: String, default: '', trim: true, maxlength: 200 },
    maxLoadKg: { type: Number, min: 1 },
    isActive: { type: Boolean, default: true, required: true },
    sortOrder: { type: Number, default: 0 },
    pricing: {
      type: new Schema<GoodsPricing>(
        { baseFare: money, includedKm: money, perKm: money, minimumFare: money },
        { _id: false },
      ),
    },
    loadingCharge: { type: Number, min: 0 },
    unloadingCharge: { type: Number, min: 0 },
  },
  { timestamps: true },
)

goodsVehicleCategorySchema.index({ isActive: 1, sortOrder: 1 })

export type GoodsVehicleCategoryDocument = HydratedDocument<GoodsVehicleCategory>
export const GoodsVehicleCategoryModel = model<GoodsVehicleCategory>(
  'GoodsVehicleCategory',
  goodsVehicleCategorySchema,
)
