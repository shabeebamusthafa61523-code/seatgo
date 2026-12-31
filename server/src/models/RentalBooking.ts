import { Schema, model, type HydratedDocument, type Types } from 'mongoose'

export const RENTAL_BOOKING_STATUSES = [
  'pending_payment',
  'pending_approval',
  'confirmed',
  'handed_over',
  'overdue',
  'returned',
  'inspected',
  'disputed',
  'closed',
  'declined',
  'cancelled',
  'no_show',
  'expired',
] as const
export type RentalBookingStatus = (typeof RENTAL_BOOKING_STATUSES)[number]

export interface ConditionReport {
  stage: 'pickup' | 'return'
  odometerKm: number
  fuelPercent: number
  notes?: string
  photoIds: Types.ObjectId[]
  recordedAt: Date
  isAgreed?: boolean
  customerComment?: string
  answeredAt?: Date
}

export interface DamageClaim {
  id: string
  description: string
  amount: number
  photoIds: Types.ObjectId[]
  status: 'submitted' | 'accepted' | 'contested' | 'decided'
  customerResponse?: string
  decidedAmount?: number
  adminReason?: string
  createdAt: Date
  answeredAt?: Date
  decidedAt?: Date
}

export interface RentalExtension {
  id: string
  endsAt: Date
  amount: number
  status: 'requested' | 'approved' | 'declined' | 'expired'
  createdAt: Date
  answeredAt?: Date
}

export interface RentalHistoryEntry {
  status: string
  by: string
  note?: string
  at: Date
}

export interface RentalBooking {
  code: string
  requestId: string
  customer: Types.ObjectId
  operator: Types.ObjectId
  operatorUser: Types.ObjectId
  vehicle: Types.ObjectId
  vehicleName: string
  categoryKey: string
  pickup: { landmark: string; pin?: { lat: number; lng: number } }
  destination?: { landmark: string; pin?: { lat: number; lng: number } }
  startsAt: Date
  endsAt: Date
  passengers: number
  /** Rent and security deposit are tracked strictly separately. */
  rentAmount: number
  depositAmount: number
  commissionPercent: number
  termsVersion: string
  cancellationFeePercent: number
  freeCancelHours: number
  status: RentalBookingStatus
  holdExpiresAt?: Date
  withChauffeur: boolean
  chauffeurName?: string
  chauffeurPhone?: string
  conditionReports: ConditionReport[]
  claims: DamageClaim[]
  extensions: RentalExtension[]
  depositRefundedAmount?: number
  depositRetainedAmount?: number
  cancellationFee?: number
  cancellationReason?: string
  cancelledBy?: 'customer' | 'operator' | 'admin'
  operatorRating?: number
  vehicleRating?: number
  history: RentalHistoryEntry[]
  createdAt: Date
  updatedAt: Date
}

const conditionSchema = new Schema<ConditionReport>(
  {
    stage: { type: String, enum: ['pickup', 'return'], required: true },
    odometerKm: { type: Number, required: true, min: 0 },
    fuelPercent: { type: Number, required: true, min: 0, max: 100 },
    notes: { type: String, trim: true, maxlength: 500 },
    photoIds: { type: [Schema.Types.ObjectId], ref: 'StoredFile', default: [] },
    recordedAt: { type: Date, default: Date.now },
    isAgreed: Boolean,
    customerComment: { type: String, trim: true, maxlength: 500 },
    answeredAt: Date,
  },
  { _id: false },
)

const claimSchema = new Schema<DamageClaim>(
  {
    id: { type: String, required: true },
    description: { type: String, required: true, trim: true, maxlength: 500 },
    amount: { type: Number, required: true, min: 1 },
    photoIds: { type: [Schema.Types.ObjectId], ref: 'StoredFile', default: [] },
    status: {
      type: String,
      enum: ['submitted', 'accepted', 'contested', 'decided'],
      default: 'submitted',
    },
    customerResponse: { type: String, trim: true, maxlength: 500 },
    decidedAmount: Number,
    adminReason: String,
    createdAt: { type: Date, default: Date.now },
    answeredAt: Date,
    decidedAt: Date,
  },
  { _id: false },
)

const extensionSchema = new Schema<RentalExtension>(
  {
    id: { type: String, required: true },
    endsAt: { type: Date, required: true },
    amount: { type: Number, required: true, min: 0 },
    status: {
      type: String,
      enum: ['requested', 'approved', 'declined', 'expired'],
      default: 'requested',
    },
    createdAt: { type: Date, default: Date.now },
    answeredAt: Date,
  },
  { _id: false },
)

const historySchema = new Schema<RentalHistoryEntry>(
  {
    status: { type: String, required: true },
    by: { type: String, required: true },
    note: String,
    at: { type: Date, default: Date.now },
  },
  { _id: false },
)

const rentalBookingSchema = new Schema<RentalBooking>(
  {
    code: { type: String, required: true, unique: true, trim: true, uppercase: true },
    requestId: { type: String, required: true, trim: true, maxlength: 80 },
    customer: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    operator: { type: Schema.Types.ObjectId, ref: 'RentalOperatorProfile', required: true },
    operatorUser: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    vehicle: { type: Schema.Types.ObjectId, ref: 'RentalVehicle', required: true },
    vehicleName: { type: String, required: true },
    categoryKey: { type: String, required: true },
    pickup: {
      landmark: { type: String, required: true, trim: true, maxlength: 250 },
      pin: { lat: Number, lng: Number },
    },
    destination: {
      landmark: { type: String, trim: true, maxlength: 250 },
      pin: { lat: Number, lng: Number },
    },
    startsAt: { type: Date, required: true },
    endsAt: { type: Date, required: true },
    passengers: { type: Number, required: true, min: 1 },
    rentAmount: { type: Number, required: true, min: 0 },
    depositAmount: { type: Number, required: true, min: 0 },
    commissionPercent: { type: Number, required: true, min: 0, max: 100 },
    termsVersion: { type: String, required: true },
    cancellationFeePercent: { type: Number, required: true, min: 0, max: 100 },
    freeCancelHours: { type: Number, required: true, min: 0 },
    status: { type: String, enum: RENTAL_BOOKING_STATUSES, default: 'pending_approval' },
    holdExpiresAt: Date,
    withChauffeur: { type: Boolean, default: true },
    chauffeurName: { type: String, trim: true, maxlength: 80 },
    chauffeurPhone: { type: String, trim: true, maxlength: 20 },
    conditionReports: { type: [conditionSchema], default: [] },
    claims: { type: [claimSchema], default: [] },
    extensions: { type: [extensionSchema], default: [] },
    depositRefundedAmount: Number,
    depositRetainedAmount: Number,
    cancellationFee: Number,
    cancellationReason: String,
    cancelledBy: { type: String, enum: ['customer', 'operator', 'admin'] },
    operatorRating: { type: Number, min: 1, max: 5 },
    vehicleRating: { type: Number, min: 1, max: 5 },
    history: { type: [historySchema], default: [] },
  },
  { timestamps: true },
)

rentalBookingSchema.index({ customer: 1, requestId: 1 }, { unique: true })
rentalBookingSchema.index({ customer: 1, createdAt: -1 })
rentalBookingSchema.index({ operator: 1, createdAt: -1 })
rentalBookingSchema.index({ vehicle: 1, status: 1 })

export type RentalBookingDocument = HydratedDocument<RentalBooking>
export const RentalBookingModel = model<RentalBooking>('RentalBooking', rentalBookingSchema)
