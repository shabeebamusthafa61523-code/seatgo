import { Schema, model, type HydratedDocument, type Types } from 'mongoose'
import { DISTRICTS, GOODS_TYPES, type District, type GoodsType } from '../data/goods.js'
import { PLACE_IDS, type PlaceId } from '../data/places.js'
import { pointSchema, type GeoPoint } from './geo.js'

export const GOODS_STATUSES = [
  'requested',
  'quotation_pending',
  'quotation_received',
  'confirmed',
  'driver_assigned',
  'driver_arrived',
  'goods_picked_up',
  'in_transit',
  'delivered',
  'completed',
  'cancelled',
] as const
export type GoodsStatus = (typeof GOODS_STATUSES)[number]

export const GOODS_ACTORS = ['customer', 'driver', 'admin'] as const
export type GoodsActor = (typeof GOODS_ACTORS)[number]

export const PRICING_MODES = ['fixed', 'quote'] as const
export type PricingMode = (typeof PRICING_MODES)[number]

export interface GoodsLocation {
  /** Set when it is one of the listed towns. */
  place?: PlaceId
  /** Name of the town or village. */
  locality: string
  district?: District
  address: string
  /** Optional position from the customer's device. */
  pin?: GeoPoint
}

export interface GoodsEstimate {
  distanceKm: number
  vehicleFare: number
  loadingCharge: number
  unloadingCharge: number
  total: number
}

export type ConfirmedPrice = Omit<GoodsEstimate, 'distanceKm'> & {
  source: PricingMode
  confirmedAt: Date
}

export interface VehicleSnapshot {
  model: string
  registration: string
  maxLoadKg: number
}

/** A driver who gave the job up before pickup. */
export interface PreviousAssignment {
  driver: Types.ObjectId
  vehicle?: Types.ObjectId
  vehicleSnapshot?: VehicleSnapshot
  confirmedPrice?: ConfirmedPrice
  cancelledAt: Date
  reason: string
}

/** How it was shown that the goods arrived. */
export const DELIVERY_METHODS = ['photo', 'code', 'admin'] as const

export interface GoodsBooking {
  /** Public booking ID, such as GT4K7P2M. */
  code: string
  customer: Types.ObjectId
  contact: { name: string; phone: string }
  pickup: GoodsLocation
  delivery: GoodsLocation
  timing: 'immediate' | 'scheduled'
  /** When the customer would like the goods collected. */
  pickupAt: Date
  /** Drivers can answer until then. */
  openUntil: Date
  goods: {
    type: GoodsType
    description: string
    weightKg: number
    itemCount: number
    dimensions?: { lengthCm: number; widthCm: number; heightCm: number }
    photos: Types.ObjectId[]
  }
  /** Copied when booking, so later changes by an admin do not rewrite history. */
  vehicleCategory: { key: string; name: string }
  loadingAssistance: boolean
  unloadingAssistance: boolean
  instructions: string
  pricingMode: PricingMode
  /** Worked out from the admin's rates. Not an agreed price. */
  estimate?: GoodsEstimate
  /** What customer and driver agreed on. Missing until then. */
  confirmedPrice?: ConfirmedPrice
  driver?: Types.ObjectId
  vehicle?: Types.ObjectId
  vehicleSnapshot?: VehicleSnapshot
  /** Never offered the booking again. */
  previousAssignments: PreviousAssignment[]
  status: GoodsStatus
  statusHistory: { status: GoodsStatus; at: Date; by: Types.ObjectId; actor: GoodsActor }[]
  /** Drivers who do not want this one. */
  declinedBy: Types.ObjectId[]
  proof: { photos: Types.ObjectId[]; note: string }
  /**
   * The customer tells it to the driver when the goods arrive, in case photos cannot be uploaded.
   * Loaded only when asked for by name, so that it never reaches the driver.
   */
  deliveryCode?: string
  deliveryCodeAttempts: number
  deliveryConfirmation?: { method: (typeof DELIVERY_METHODS)[number]; at: Date }
  receiptConfirmedAt?: Date
  cancelledBy?: GoodsActor
  cancelReason?: string
  /** Raised by quote changes, so that they conflict with a selection at the same moment. */
  revision: number
  createdAt: Date
  updatedAt: Date
}

const money = { type: Number, min: 0, required: true }
const fileIds = { type: [{ type: Schema.Types.ObjectId, ref: 'StoredFile' }], default: [] }

const confirmedPriceSchema = new Schema<ConfirmedPrice>(
  {
    vehicleFare: money,
    loadingCharge: money,
    unloadingCharge: money,
    total: money,
    source: { type: String, enum: PRICING_MODES, required: true },
    confirmedAt: { type: Date, required: true },
  },
  { _id: false },
)

const vehicleSnapshotSchema = new Schema<VehicleSnapshot>(
  {
    model: { type: String, required: true },
    registration: { type: String, required: true },
    maxLoadKg: { type: Number, required: true },
  },
  { _id: false },
)

const locationSchema = new Schema<GoodsLocation>(
  {
    place: { type: String, enum: PLACE_IDS },
    locality: { type: String, required: true, maxlength: 80 },
    district: { type: String, enum: DISTRICTS },
    address: { type: String, required: true, maxlength: 300 },
    pin: { type: pointSchema },
  },
  { _id: false },
)

const goodsBookingSchema = new Schema<GoodsBooking>(
  {
    code: { type: String, required: true, unique: true },
    customer: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    contact: {
      name: { type: String, required: true },
      phone: { type: String, required: true },
    },
    pickup: { type: locationSchema, required: true },
    delivery: { type: locationSchema, required: true },
    timing: { type: String, enum: ['immediate', 'scheduled'], required: true },
    pickupAt: { type: Date, required: true },
    openUntil: { type: Date, required: true },
    goods: {
      // Spelled out, because "type" has a special meaning in Mongoose.
      type: { type: String, enum: GOODS_TYPES, required: true },
      description: { type: String, required: true, maxlength: 500 },
      weightKg: { type: Number, required: true, min: 1 },
      itemCount: { type: Number, required: true, min: 1 },
      dimensions: {
        type: new Schema(
          {
            lengthCm: { type: Number, required: true, min: 1 },
            widthCm: { type: Number, required: true, min: 1 },
            heightCm: { type: Number, required: true, min: 1 },
          },
          { _id: false },
        ),
      },
      photos: fileIds,
    },
    vehicleCategory: {
      key: { type: String, required: true },
      name: { type: String, required: true },
    },
    loadingAssistance: { type: Boolean, required: true },
    unloadingAssistance: { type: Boolean, required: true },
    instructions: { type: String, default: '', maxlength: 500 },
    pricingMode: { type: String, enum: PRICING_MODES, required: true },
    estimate: {
      type: new Schema(
        {
          distanceKm: { type: Number, required: true, min: 0 },
          vehicleFare: money,
          loadingCharge: money,
          unloadingCharge: money,
          total: money,
        },
        { _id: false },
      ),
    },
    confirmedPrice: { type: confirmedPriceSchema },
    driver: { type: Schema.Types.ObjectId, ref: 'User' },
    vehicle: { type: Schema.Types.ObjectId, ref: 'GoodsVehicle' },
    vehicleSnapshot: { type: vehicleSnapshotSchema },
    previousAssignments: {
      type: [
        new Schema<PreviousAssignment>(
          {
            driver: { type: Schema.Types.ObjectId, ref: 'User', required: true },
            vehicle: { type: Schema.Types.ObjectId, ref: 'GoodsVehicle' },
            vehicleSnapshot: { type: vehicleSnapshotSchema },
            confirmedPrice: { type: confirmedPriceSchema },
            cancelledAt: { type: Date, required: true },
            reason: { type: String, required: true },
          },
          { _id: false },
        ),
      ],
      default: [],
    },
    status: { type: String, enum: GOODS_STATUSES, required: true },
    statusHistory: {
      type: [
        new Schema(
          {
            status: { type: String, enum: GOODS_STATUSES, required: true },
            at: { type: Date, required: true },
            by: { type: Schema.Types.ObjectId, ref: 'User', required: true },
            actor: { type: String, enum: GOODS_ACTORS, required: true },
          },
          { _id: false },
        ),
      ],
      default: [],
    },
    declinedBy: { type: [{ type: Schema.Types.ObjectId, ref: 'User' }], default: [] },
    proof: {
      photos: fileIds,
      note: { type: String, default: '', maxlength: 300 },
    },
    deliveryCode: { type: String, select: false },
    deliveryCodeAttempts: { type: Number, default: 0 },
    deliveryConfirmation: {
      type: new Schema(
        {
          method: { type: String, enum: DELIVERY_METHODS, required: true },
          at: { type: Date, required: true },
        },
        { _id: false },
      ),
    },
    receiptConfirmedAt: Date,
    cancelledBy: { type: String, enum: GOODS_ACTORS },
    cancelReason: String,
    revision: { type: Number, default: 0 },
  },
  { timestamps: true },
)

goodsBookingSchema.index({ customer: 1, createdAt: -1 })
goodsBookingSchema.index({ driver: 1, createdAt: -1 })
goodsBookingSchema.index({ status: 1, createdAt: -1 })
// Requests a driver can answer.
goodsBookingSchema.index({ status: 1, 'pickup.district': 1, 'vehicleCategory.key': 1, openUntil: 1 })
goodsBookingSchema.index({ vehicle: 1, status: 1 })
// Checked before a file is deleted.
goodsBookingSchema.index({ 'goods.photos': 1 })
goodsBookingSchema.index({ 'proof.photos': 1 })

export type GoodsBookingDocument = HydratedDocument<GoodsBooking>
export const GoodsBookingModel = model<GoodsBooking>('GoodsBooking', goodsBookingSchema)
