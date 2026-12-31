import { z } from 'zod'
import { VEHICLE_KINDS } from '../models/AssistanceServiceType.js'
import { COMPLAINT_CATEGORIES } from '../models/Complaint.js'
import { objectId } from './common.js'

const geoPointSchema = z.object({
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
})

const placeSchema = z.object({
  landmark: z.string().trim().min(2).max(250),
  area: z.string().trim().min(1).max(80).optional(),
  pin: geoPointSchema.optional(),
  accuracyM: z.number().min(0).max(10_000).optional(),
})

const priceLineSchema = z.object({
  label: z.string().trim().min(1).max(80),
  amount: z.number().int().min(0).max(500_000),
})

export const servicesQuerySchema = z.object({
  lat: z.coerce.number().min(-90).max(90).optional(),
  lng: z.coerce.number().min(-180).max(180).optional(),
})

export const customerVehicleSchema = z.object({
  kind: z.enum(VEHICLE_KINDS),
  model: z.string().trim().min(2).max(60),
  registration: z.string().trim().min(4).max(20),
  colour: z.string().trim().max(30).optional(),
})

export const estimateSchema = z.object({
  service: z.string().trim().min(2).max(45),
  vehicleId: objectId,
  location: placeSchema,
  destination: placeSchema.optional(),
})

export const createRequestSchema = z.object({
  service: z.string().trim().min(2).max(45),
  vehicleId: objectId,
  location: placeSchema,
  destination: placeSchema.optional(),
  isSafe: z.boolean(),
  isEmergency: z.boolean().optional(),
  description: z.string().trim().min(5).max(500),
  photoIds: z.array(objectId).max(4).default([]),
  contact: z.object({
    name: z.string().trim().min(2).max(80),
    phone: z.string().trim().min(8).max(20),
    alternatePhone: z.string().trim().min(8).max(20).optional(),
  }),
})

export const cancelRequestSchema = z.object({
  reason: z.string().trim().max(300).optional(),
})

export const answerQuoteSchema = z.object({
  isAccepted: z.boolean(),
})

export const answerExtraSchema = z.object({
  isApproved: z.boolean(),
})

export const reviewSchema = z.object({
  rating: z.number().int().min(1).max(5),
  comment: z.string().trim().max(1000).optional(),
})

export const complaintSchema = z.object({
  category: z.enum(COMPLAINT_CATEGORIES),
  description: z.string().trim().min(10).max(2000),
})

export const providerProfileSchema = z.object({
  businessName: z.string().trim().max(100).optional(),
  contactName: z.string().trim().min(2).max(80),
  phone: z.string().trim().min(8).max(20),
  address: z.string().trim().min(5).max(300),
  base: z.object({
    landmark: z.string().trim().min(2).max(200),
    area: z.string().trim().max(80).optional(),
    pin: geoPointSchema,
  }),
  radiusKm: z.number().min(1).max(200),
  isAlwaysOpen: z.boolean().default(false),
  openFrom: z.string().trim().max(5).optional(),
  openTo: z.string().trim().max(5).optional(),
  takesEmergencies: z.boolean().optional(),
})

export const skillsSchema = z.object({
  skills: z.array(z.string().trim().min(2).max(45)).min(1),
})

export const documentSchema = z.object({
  kind: z.string().trim().min(2).max(60),
  fileId: objectId,
  expiresOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
})

export const onlineSchema = z.object({
  isOnline: z.boolean(),
})

export const locationSchema = z.object({
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
  accuracyM: z.number().min(0).max(10_000),
})

export const assistanceVehicleSchema = z.object({
  label: z.string().trim().min(2).max(80),
  registration: z.string().trim().min(4).max(20),
  kind: z.string().trim().min(2).max(40),
  canTow: z.boolean().default(false),
  towCapacityKg: z.number().int().min(1).max(50_000).optional(),
  equipment: z.array(z.string().trim().min(1).max(60)).default([]),
})

export const acceptOfferSchema = z.object({
  quote: z
    .object({
      lines: z.array(priceLineSchema).min(1),
      note: z.string().trim().max(300).optional(),
    })
    .optional(),
})

export const advanceStatusSchema = z.object({
  status: z.enum(['en_route', 'arrived', 'loaded', 'delivered', 'completed']),
})

export const startJobSchema = z.object({
  startCode: z.string().trim().min(4).max(8),
})

export const extraChargeSchema = z.object({
  reason: z.string().trim().min(5).max(300),
  lines: z.array(priceLineSchema).min(1),
})

export const jobPhotosSchema = z.object({
  stage: z.enum(['before', 'after']),
  photoIds: z.array(objectId).min(1).max(6),
})

export const reasonSchema = z.object({
  reason: z.string().trim().min(3).max(300),
})

export const adminAssignSchema = z.object({
  providerId: objectId,
  reason: z.string().trim().min(3).max(300),
})

export const adminAdjustSchema = z.object({
  lines: z.array(priceLineSchema).min(1),
  reason: z.string().trim().min(3).max(300),
})

export const adminVerificationDecisionSchema = z.object({
  status: z.enum(['verified', 'rejected']),
  reason: z.string().trim().max(300).optional(),
})

export const adminVehicleDecisionSchema = z.object({
  status: z.enum(['approved', 'rejected']),
  revision: z.number().int().min(1),
  reason: z.string().trim().max(300).optional(),
})

export const adminDocDecisionSchema = z.object({
  status: z.enum(['approved', 'rejected']),
  reason: z.string().trim().max(300).optional(),
})

export const adminSuspensionSchema = z.object({
  isSuspended: z.boolean(),
  reason: z.string().trim().max(300).optional(),
})

export const adminServiceInputSchema = z.object({
  name: z.string().trim().min(2).max(80),
  description: z.string().trim().min(5).max(400),
  vehicleKinds: z.array(z.enum(VEHICLE_KINDS)).min(1),
  needsDestination: z.boolean().default(false),
  requiresTow: z.boolean().optional(),
  callOutCharge: z.number().int().min(0).max(50_000).optional(),
  perKmRate: z.number().int().min(0).max(5_000).optional(),
  isActive: z.boolean().default(true),
})

export const adminCreateServiceSchema = adminServiceInputSchema.extend({
  key: z.string().trim().toLowerCase().regex(/^[a-z][a-z0-9_]{1,40}$/),
})

export const adminAreaSchema = z.object({
  name: z.string().trim().min(2).max(80),
})

export const adminAreaStatusSchema = z.object({
  isActive: z.boolean(),
})

export const adminSettingsSchema = z.object({
  startRadiusKm: z.number().min(1).max(200),
  radiusStepKm: z.number().min(1).max(100),
  maxRadiusKm: z.number().min(1).max(300),
  providersPerWave: z.number().int().min(1).max(20),
  offerSeconds: z.number().int().min(15).max(300),
  maxWaves: z.number().int().min(1).max(10),
  cancellationFeeRs: z.number().int().min(0).max(10_000),
  freeCancelMinutes: z.number().int().min(0).max(60),
  staleLocationMinutes: z.number().int().min(1).max(120),
  requiredDocuments: z.array(z.string().trim().min(2).max(60)).min(1),
})

export const adminComplaintDecisionSchema = z.object({
  status: z.enum(['in_review', 'resolved', 'dismissed']),
  resolution: z.string().trim().min(3).max(2000).optional(),
})
