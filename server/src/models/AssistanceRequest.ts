import { Schema, model, type HydratedDocument, type Types } from 'mongoose'
import { VEHICLE_KINDS, type VehicleKind } from './AssistanceServiceType.js'

export const ASSISTANCE_STATUSES = [
  'searching',
  'needs_operator',
  'assigned',
  'en_route',
  'arrived',
  'in_progress',
  'loaded',
  'delivered',
  'completed',
  'closed',
  'no_provider',
  'cancelled',
] as const
export type AssistanceStatus = (typeof ASSISTANCE_STATUSES)[number]

export const OPEN_ASSISTANCE_STATUSES: readonly AssistanceStatus[] = [
  'searching',
  'needs_operator',
  'assigned',
  'en_route',
  'arrived',
  'in_progress',
  'loaded',
  'delivered',
]

export const ACTIVE_JOB_STATUSES: readonly AssistanceStatus[] = [
  'assigned',
  'en_route',
  'arrived',
  'in_progress',
  'loaded',
  'delivered',
]

export interface PriceLine {
  label: string
  amount: number
}

export interface AssistanceQuote {
  id: string
  provider: Types.ObjectId
  lines: PriceLine[]
  total: number
  note?: string
  status: 'pending' | 'accepted' | 'declined' | 'expired'
  expiresAt: Date
  createdAt: Date
  answeredAt?: Date
}

export interface AssistanceExtra {
  id: string
  reason: string
  lines: PriceLine[]
  total: number
  status: 'waiting' | 'approved' | 'declined'
  createdAt: Date
  answeredAt?: Date
}

export interface AssistanceHistoryEntry {
  status: string
  by: string
  note?: string
  at: Date
}

export interface AssistancePlaceSnapshot {
  landmark: string
  area?: string
  pin?: { lat: number; lng: number }
  accuracyM?: number
}

export interface AssistanceRequest {
  code: string
  customer: Types.ObjectId
  provider?: Types.ObjectId
  providerUser?: Types.ObjectId
  serviceKey: string
  serviceName: string
  requiresTow: boolean
  isEmergency: boolean
  isSafe: boolean
  vehicle: {
    sourceId: Types.ObjectId
    kind: VehicleKind
    model: string
    registration: string
    colour?: string
  }
  location: AssistancePlaceSnapshot
  destination?: AssistancePlaceSnapshot
  description: string
  photoIds: Types.ObjectId[]
  beforePhotoIds: Types.ObjectId[]
  afterPhotoIds: Types.ObjectId[]
  contact: {
    name: string
    phone: string
    alternatePhone?: string
  }
  status: AssistanceStatus
  priceState: 'none' | 'estimated' | 'quoted' | 'agreed' | 'final'
  priceLines: PriceLine[]
  priceTotal?: number
  quotes: AssistanceQuote[]
  extras: AssistanceExtra[]
  startCode?: string
  startCodeAttempts: number
  wave: number
  currentRadiusKm: number
  excludedProviders: Types.ObjectId[]
  cancellationFeeRs?: number
  cancellationReason?: string
  cancelledBy?: 'customer' | 'provider' | 'admin'
  assignedAt?: Date
  startedAt?: Date
  completedAt?: Date
  closedAt?: Date
  rating?: number
  reviewComment?: string
  history: AssistanceHistoryEntry[]
  createdAt: Date
  updatedAt: Date
}

const priceLineSchema = new Schema<PriceLine>(
  {
    label: { type: String, required: true, trim: true, maxlength: 80 },
    amount: { type: Number, required: true, min: 0 },
  },
  { _id: false },
)

const placeSnapshotSchema = new Schema<AssistancePlaceSnapshot>(
  {
    landmark: { type: String, required: true, trim: true, maxlength: 250 },
    area: { type: String, trim: true, maxlength: 80 },
    pin: {
      lat: Number,
      lng: Number,
    },
    accuracyM: Number,
  },
  { _id: false },
)

const quoteSchema = new Schema<AssistanceQuote>(
  {
    id: { type: String, required: true },
    provider: { type: Schema.Types.ObjectId, ref: 'AssistanceProviderProfile', required: true },
    lines: { type: [priceLineSchema], required: true },
    total: { type: Number, required: true, min: 0 },
    note: { type: String, trim: true, maxlength: 300 },
    status: {
      type: String,
      enum: ['pending', 'accepted', 'declined', 'expired'],
      default: 'pending',
    },
    expiresAt: { type: Date, required: true },
    createdAt: { type: Date, default: Date.now },
    answeredAt: Date,
  },
  { _id: false },
)

const extraSchema = new Schema<AssistanceExtra>(
  {
    id: { type: String, required: true },
    reason: { type: String, required: true, trim: true, maxlength: 300 },
    lines: { type: [priceLineSchema], required: true },
    total: { type: Number, required: true, min: 1 },
    status: { type: String, enum: ['waiting', 'approved', 'declined'], default: 'waiting' },
    createdAt: { type: Date, default: Date.now },
    answeredAt: Date,
  },
  { _id: false },
)

const historySchema = new Schema<AssistanceHistoryEntry>(
  {
    status: { type: String, required: true },
    by: { type: String, required: true },
    note: String,
    at: { type: Date, default: Date.now },
  },
  { _id: false },
)

const assistanceRequestSchema = new Schema<AssistanceRequest>(
  {
    code: { type: String, required: true, unique: true, trim: true, uppercase: true },
    customer: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    provider: { type: Schema.Types.ObjectId, ref: 'AssistanceProviderProfile' },
    providerUser: { type: Schema.Types.ObjectId, ref: 'User' },
    serviceKey: { type: String, required: true },
    serviceName: { type: String, required: true },
    requiresTow: { type: Boolean, default: false },
    isEmergency: { type: Boolean, default: false },
    isSafe: { type: Boolean, required: true },
    vehicle: {
      sourceId: { type: Schema.Types.ObjectId, required: true },
      kind: { type: String, enum: VEHICLE_KINDS, required: true },
      model: { type: String, required: true },
      registration: { type: String, required: true },
      colour: String,
    },
    location: { type: placeSnapshotSchema, required: true },
    destination: { type: placeSnapshotSchema },
    description: { type: String, required: true, trim: true, maxlength: 500 },
    photoIds: { type: [Schema.Types.ObjectId], ref: 'StoredFile', default: [] },
    beforePhotoIds: { type: [Schema.Types.ObjectId], ref: 'StoredFile', default: [] },
    afterPhotoIds: { type: [Schema.Types.ObjectId], ref: 'StoredFile', default: [] },
    contact: {
      name: { type: String, required: true, trim: true, maxlength: 80 },
      phone: { type: String, required: true, trim: true, maxlength: 20 },
      alternatePhone: { type: String, trim: true, maxlength: 20 },
    },
    status: { type: String, enum: ASSISTANCE_STATUSES, default: 'searching' },
    priceState: {
      type: String,
      enum: ['none', 'estimated', 'quoted', 'agreed', 'final'],
      default: 'none',
    },
    priceLines: { type: [priceLineSchema], default: [] },
    priceTotal: Number,
    quotes: { type: [quoteSchema], default: [] },
    extras: { type: [extraSchema], default: [] },
    startCode: String,
    startCodeAttempts: { type: Number, default: 0, min: 0 },
    wave: { type: Number, default: 1, min: 1 },
    currentRadiusKm: { type: Number, default: 10, min: 1 },
    excludedProviders: {
      type: [Schema.Types.ObjectId],
      ref: 'AssistanceProviderProfile',
      default: [],
    },
    cancellationFeeRs: Number,
    cancellationReason: String,
    cancelledBy: { type: String, enum: ['customer', 'provider', 'admin'] },
    assignedAt: Date,
    startedAt: Date,
    completedAt: Date,
    closedAt: Date,
    rating: { type: Number, min: 1, max: 5 },
    reviewComment: String,
    history: { type: [historySchema], default: [] },
  },
  { timestamps: true },
)

assistanceRequestSchema.index({ customer: 1, createdAt: -1 })
assistanceRequestSchema.index({ provider: 1, createdAt: -1 })
assistanceRequestSchema.index({ status: 1, createdAt: 1 })
// Enforce at most one open assistance request per customer at the database level.
assistanceRequestSchema.index(
  { customer: 1 },
  {
    name: 'one_open_assistance_request_per_customer',
    unique: true,
    partialFilterExpression: {
      status: { $in: OPEN_ASSISTANCE_STATUSES },
    },
  },
)

export type AssistanceRequestDocument = HydratedDocument<AssistanceRequest>
export const AssistanceRequestModel = model<AssistanceRequest>(
  'AssistanceRequest',
  assistanceRequestSchema,
)
