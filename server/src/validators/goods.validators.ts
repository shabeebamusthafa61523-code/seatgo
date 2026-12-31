import { z } from 'zod'
import { DISTRICTS, GOODS_TYPES } from '../data/goods.js'
import { PLACE_IDS } from '../data/places.js'
import { COMPLAINT_CATEGORIES, COMPLAINT_STATUSES } from '../models/Complaint.js'
import { VERIFICATION_STATUSES } from '../models/DriverProfile.js'
import { GOODS_STATUSES, PRICING_MODES } from '../models/GoodsBooking.js'
import { GOODS_VEHICLE_STATUSES } from '../models/GoodsVehicle.js'
import { hasContactDetails } from '../utils/contactDetails.js'
import { addDays, fromIst, today } from '../utils/time.js'
import { isoDate, objectId, pageQuery, personName, phone, placeId } from './common.js'
import { vehicleSchema } from './driver.validators.js'

const MAX_WEIGHT_KG = 100_000
const MAX_DAYS_AHEAD = 90

const rupees = z.int().min(0).max(10_000_000)
const weightKg = z.int().min(1, 'Enter the weight in kg').max(MAX_WEIGHT_KG)
const reason = z.string().trim().min(3, 'Give a reason').max(300)
/** Shown to people who have not agreed on a job yet, so contact details do not belong here. */
const publicText = (text: z.ZodString) =>
  text.refine((value) => !hasContactDetails(value), {
    message: 'Leave out phone numbers, email addresses and links. They are shared once a driver is confirmed.',
  })
const search = z.string().trim().max(80).optional()
const categoryKey = z
  .string()
  .max(40)
  .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, 'Use lowercase letters, numbers and hyphens')
const fileIds = (max: number) =>
  z
    .array(objectId)
    .max(max)
    .refine((ids) => new Set(ids).size === ids.length, 'Add each photo once')

export const goodsBookingParams = z.object({
  code: z.string().regex(/^GT[A-Z0-9]{6}$/, 'Not a valid booking ID'),
})
export const goodsFileParams = goodsBookingParams.extend({ fileId: objectId })
export const goodsQuoteParams = goodsBookingParams.extend({ quoteId: objectId })
export const categoryParams = z.object({ key: categoryKey })

/* Customer */

const area = z.object({
  /** One of the listed towns. Leave out for anywhere else. */
  place: placeId.optional(),
  locality: publicText(z.string().trim().min(2).max(80)).optional(),
  district: z.enum(DISTRICTS).optional(),
  pin: z
    .object({ lat: z.number().min(-90).max(90), lng: z.number().min(-180).max(180) })
    .optional(),
})
type Area = z.output<typeof area>

const hasPickupArea = ({ place, district }: Area) => Boolean(place || district)
const PICKUP_AREA = { path: ['district'], message: 'Choose the district for this pickup' }

const location = area
  .extend({ address: z.string().trim().min(5, 'Enter the full address').max(300) })
  .refine(({ place, locality }) => place || locality, {
    path: ['locality'],
    message: 'Choose a town or enter its name',
  })
export type GoodsLocationInput = z.output<typeof location>

const service = {
  vehicleCategory: categoryKey,
  loadingAssistance: z.boolean(),
  unloadingAssistance: z.boolean(),
}

export const estimateSchema = z.object({
  pickup: area.refine(hasPickupArea, PICKUP_AREA),
  delivery: area,
  weightKg,
  ...service,
})
export type EstimateInput = z.output<typeof estimateSchema>

const timing = z.discriminatedUnion('type', [
  z.object({ type: z.literal('immediate') }),
  z
    .object({
      type: z.literal('scheduled'),
      date: isoDate,
      /** Minutes after midnight, Indian time. */
      time: z.int().min(0).max(1439),
    })
    .refine(({ date, time }) => fromIst(date, time).getTime() > Date.now(), {
      path: ['time'],
      message: 'Choose a pickup time in the future',
    })
    .refine(({ date, time }) => fromIst(date, time) <= addDays(new Date(), MAX_DAYS_AHEAD), {
      path: ['date'],
      message: `Choose a date within ${MAX_DAYS_AHEAD} days`,
    }),
])

const centimetres = z.int().min(1).max(3000)

export const createGoodsBookingSchema = z
  .object({
    pickup: location.refine(hasPickupArea, PICKUP_AREA),
    delivery: location,
    timing,
    goods: z.object({
      type: z.enum(GOODS_TYPES),
      description: publicText(z.string().trim().min(3, 'Describe the goods').max(500)),
      weightKg,
      itemCount: z.int().min(1).max(10_000),
      dimensions: z
        .object({ lengthCm: centimetres, widthCm: centimetres, heightCm: centimetres })
        .optional(),
      photoIds: fileIds(6).default([]),
    }),
    ...service,
    instructions: z.string().trim().max(500).default(''),
    /** The account's own details are used when left out. */
    contact: z.object({ name: personName, phone }).optional(),
    pricingMode: z.enum(PRICING_MODES),
    /** The estimate the customer saw, to refuse the booking if the rates changed since. */
    expectedTotal: rupees.optional(),
  })
  .refine(({ pricingMode, expectedTotal }) => pricingMode === 'quote' || expectedTotal !== undefined, {
    path: ['expectedTotal'],
    message: 'Get an estimate first',
  })
export type CreateGoodsBookingInput = z.output<typeof createGoodsBookingSchema>

export const optionalReasonSchema = z.object({ reason: reason.optional() })
export const reasonSchema = z.object({ reason })

export const listGoodsQuery = pageQuery.extend({ status: z.enum(GOODS_STATUSES).optional() })
export type ListGoodsQuery = z.output<typeof listGoodsQuery>

export const complaintSchema = z.object({
  category: z.enum(COMPLAINT_CATEGORIES),
  description: z.string().trim().min(10, 'Tell us what happened').max(2000),
})
export type ComplaintInput = z.output<typeof complaintSchema>

/* Driver */

export const providerSchema = z
  .object({
    operatingPlaces: z.array(placeId).max(PLACE_IDS.length).optional(),
    operatingDistricts: z.array(z.enum(DISTRICTS)).max(DISTRICTS.length).optional(),
  })
  .transform(({ operatingPlaces, operatingDistricts }) => ({
    ...(operatingPlaces && { operatingPlaces: [...new Set(operatingPlaces)] }),
    ...(operatingDistricts && { operatingDistricts: [...new Set(operatingDistricts)] }),
  }))
export type ProviderInput = z.output<typeof providerSchema>

export const availabilitySchema = z.object({ isAvailable: z.boolean() })

export const goodsVehicleSchema = z.object({
  category: categoryKey,
  model: publicText(z.string().trim().min(1).max(40)),
  registration: vehicleSchema.shape.registration,
  maxLoadKg: weightKg,
  photoIds: fileIds(5).default([]),
})
export type GoodsVehicleInput = z.output<typeof goodsVehicleSchema>

/** Unlike taxi papers, these must be uploaded: links to other sites are not taken. */
export const goodsDocumentSchema = z
  .object({
    kind: z.enum(['vehicle_registration', 'insurance', 'permit']),
    vehicleId: objectId,
    fileId: objectId,
    documentNumber: z.string().trim().max(40).optional(),
    expiresOn: isoDate.refine((value) => value >= today(), 'This document has expired').optional(),
  })
  .refine(({ kind, expiresOn }) => kind !== 'insurance' || expiresOn, {
    path: ['expiresOn'],
    message: 'Enter when the insurance ends',
  })
export type GoodsDocumentInput = z.output<typeof goodsDocumentSchema>

export const listRequestsQuery = pageQuery.extend({ mode: z.enum(PRICING_MODES).optional() })
export type ListRequestsQuery = z.output<typeof listRequestsQuery>

export const acceptSchema = z.object({ vehicleId: objectId })

export const quoteSchema = z.object({
  vehicleId: objectId,
  vehicleFare: rupees.min(1, 'Enter your price'),
  loadingCharge: rupees.default(0),
  unloadingCharge: rupees.default(0),
  note: publicText(z.string().trim().max(300)).default(''),
  validHours: z.int().min(1).max(72).default(24),
})
export type QuoteInput = z.output<typeof quoteSchema>

export const jobStatusSchema = z.discriminatedUnion('status', [
  z.object({
    status: z.enum(['driver_assigned', 'driver_arrived', 'goods_picked_up', 'in_transit']),
  }),
  z.object({
    status: z.literal('delivered'),
    /** From the customer. Needed only without a delivery photo. */
    deliveryCode: z.string().regex(/^\d{6}$/, 'Enter the 6-digit code').optional(),
  }),
])
export type JobStatusInput = z.output<typeof jobStatusSchema>

export const proofSchema = z.object({
  photoIds: fileIds(5).min(1, 'Add a photo'),
  note: z.string().trim().max(300).optional(),
})
export type ProofInput = z.output<typeof proofSchema>

/* Admin */

const pricing = z.object({
  baseFare: rupees,
  includedKm: z.number().min(0).max(5000),
  perKm: z.number().min(0).max(100_000),
  minimumFare: rupees,
})
const categoryFields = z.object({
  name: z.string().trim().min(2).max(60),
  description: z.string().trim().max(200),
  isActive: z.boolean(),
  sortOrder: z.int().min(0).max(1000),
  // Null clears these. Without prices, bookings need quotes.
  maxLoadKg: weightKg.nullable(),
  pricing: pricing.nullable(),
  loadingCharge: rupees.nullable(),
  unloadingCharge: rupees.nullable(),
})
export const createCategorySchema = categoryFields
  .partial()
  .extend({ key: categoryKey, name: categoryFields.shape.name })
export type CreateCategoryInput = z.output<typeof createCategorySchema>

export const updateCategorySchema = categoryFields
  .partial()
  .refine((changes) => Object.keys(changes).length > 0, 'Nothing to change')
export type UpdateCategoryInput = z.output<typeof updateCategorySchema>

export const reviewProviderSchema = z.discriminatedUnion('status', [
  z.object({ status: z.literal('verified') }),
  z.object({ status: z.literal('rejected'), reason }),
])
export type ReviewProviderInput = z.output<typeof reviewProviderSchema>

export const suspendProviderSchema = z.discriminatedUnion('isSuspended', [
  z.object({ isSuspended: z.literal(true), reason }),
  z.object({ isSuspended: z.literal(false), reason: reason.optional() }),
])
export type SuspendProviderInput = z.output<typeof suspendProviderSchema>

/** The revision the admin looked at, to refuse the decision if the driver changed the vehicle since. */
const revision = z.int().min(0)
export const reviewGoodsVehicleSchema = z.discriminatedUnion('status', [
  z.object({ status: z.literal('approved'), revision }),
  z.object({ status: z.literal('rejected'), revision, reason }),
])
export type ReviewGoodsVehicleInput = z.output<typeof reviewGoodsVehicleSchema>

export const adminBookingsQuery = listGoodsQuery.extend({
  mode: z.enum(PRICING_MODES).optional(),
  /** A booking ID, or part of the contact's name. */
  search,
})
export type AdminBookingsQuery = z.output<typeof adminBookingsQuery>

export const adminProvidersQuery = pageQuery.extend({
  status: z.enum(VERIFICATION_STATUSES).optional(),
  suspended: z.enum(['true', 'false']).transform((value) => value === 'true').optional(),
})
export type AdminProvidersQuery = z.output<typeof adminProvidersQuery>

export const adminVehiclesQuery = pageQuery.extend({
  status: z.enum(GOODS_VEHICLE_STATUSES).optional(),
  category: categoryKey.optional(),
})
export type AdminVehiclesQuery = z.output<typeof adminVehiclesQuery>

export const adminComplaintsQuery = pageQuery.extend({
  status: z.enum(COMPLAINT_STATUSES).optional(),
})
export type AdminComplaintsQuery = z.output<typeof adminComplaintsQuery>

export const updateComplaintSchema = z.discriminatedUnion('status', [
  z.object({ status: z.literal('in_review') }),
  z.object({ status: z.enum(['resolved', 'dismissed']), resolution: reason.max(2000) }),
])
export type UpdateComplaintInput = z.output<typeof updateComplaintSchema>
