import { z } from 'zod'
import { COMPLAINT_CATEGORIES } from '../models/Complaint.js'
import { objectId } from './common.js'

const placeSchema = z.object({
  landmark: z.string().trim().min(2).max(250),
  pin: z.object({ lat: z.number().min(-90).max(90), lng: z.number().min(-180).max(180) }).optional(),
})

export const quoteSchema = z.object({
  vehicleId: objectId,
  startsAt: z.number().int().positive(),
  endsAt: z.number().int().positive(),
  withChauffeur: z.boolean().optional(),
})

export const createBookingSchema = z.object({
  requestId: z.string().trim().min(4).max(80),
  vehicleId: objectId,
  pickup: placeSchema,
  destination: placeSchema.optional(),
  startsAt: z.number().int().positive(),
  endsAt: z.number().int().positive(),
  passengers: z.number().int().min(1).max(60),
  termsVersion: z.string().trim().min(1).max(20),
  withChauffeur: z.boolean().optional(),
})

export const cancelSchema = z.object({ reason: z.string().trim().max(300).optional() })
export const reasonSchema = z.object({ reason: z.string().trim().min(3).max(300) })
export const extensionSchema = z.object({ endsAt: z.number().int().positive() })

export const conditionAnswerSchema = z.object({
  isAgreed: z.boolean(),
  comment: z.string().trim().max(500).optional(),
})

export const claimAnswerSchema = z.object({
  isAccepted: z.boolean(),
  response: z.string().trim().max(500).optional(),
})

export const reviewSchema = z.object({
  rating: z.number().int().min(1).max(5),
  comment: z.string().trim().max(1000).optional(),
})

export const complaintSchema = z.object({
  category: z.enum(COMPLAINT_CATEGORIES),
  description: z.string().trim().min(10).max(2000),
})

export const documentSchema = z.object({
  kind: z.string().trim().min(2).max(60),
  fileId: objectId,
  expiresOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
})

export const operatorProfileSchema = z
  .object({
    operatorType: z.enum(['individual', 'business']).optional(),
    kind: z.enum(['individual', 'business']).optional(),
    businessName: z.string().trim().max(100).optional(),
    contactName: z.string().trim().min(2).max(80),
    phone: z.string().trim().min(8).max(20),
    address: z.string().trim().min(5).max(300),
    about: z.string().trim().max(500).optional(),
    areas: z.array(z.string().trim().min(2).max(80)).min(1).max(20),
  })
  .transform((data) => ({
    operatorType: data.operatorType ?? data.kind ?? 'individual',
    businessName: data.businessName,
    contactName: data.contactName,
    phone: data.phone,
    address: data.address,
    about: data.about,
    areas: data.areas,
  }))

export const vehicleSchema = z
  .object({
    name: z.string().trim().min(2).max(100),
    description: z.string().trim().max(600).optional(),
    categoryKey: z.string().trim().toLowerCase().min(2).max(45).optional(),
    category: z.string().trim().toLowerCase().min(2).max(45).optional(),
    registration: z.string().trim().min(4).max(20),
    isCommercial: z.boolean().default(true),
    year: z.number().int().min(1995).max(2035),
    seats: z.number().int().min(2).max(60),
    luggage: z.number().int().min(0).max(40),
    hasAc: z.boolean().default(true),
    transmission: z.enum(['manual', 'automatic']).default('manual'),
    fuel: z.enum(['petrol', 'diesel', 'cng', 'electric', 'hybrid']).default('diesel'),
    hasChauffeur: z.boolean().optional(),
    photoIds: z.array(objectId).max(10).default([]),
  })
  .refine((d) => Boolean(d.categoryKey || d.category), {
    message: 'Category is required.',
    path: ['categoryKey'],
  })
  .transform((d) => ({
    name: d.name,
    description: d.description,
    categoryKey: (d.categoryKey ?? d.category)!,
    registration: d.registration,
    isCommercial: d.isCommercial,
    year: d.year,
    seats: d.seats,
    luggage: d.luggage,
    hasAc: d.hasAc,
    transmission: d.transmission,
    fuel: d.fuel,
    hasChauffeur: d.hasChauffeur,
    photoIds: d.photoIds,
  }))

export const pauseSchema = z.object({ isPaused: z.boolean() })

export const ratesSchema = z
  .object({
    hourly: z.number().int().min(0).optional(),
    daily: z.number().int().min(0).optional(),
    weekly: z.number().int().min(0).optional(),
    includedKmPerDay: z.number().int().min(0).default(250),
    extraKmRate: z.number().int().min(0).optional(),
    extraKm: z.number().int().min(0).optional(),
    extraHourRate: z.number().int().min(0).optional(),
    extraHour: z.number().int().min(0).optional(),
    deposit: z.number().int().min(0).default(0),
    fuelPolicy: z.string().trim().max(200).default('Excluded — billed as per actuals'),
    tollPolicy: z.string().trim().max(200).default('Tolls and parking paid by customer'),
  })
  .transform((d) => ({
    hourly: d.hourly,
    daily: d.daily,
    weekly: d.weekly,
    includedKmPerDay: d.includedKmPerDay,
    extraKmRate: d.extraKmRate ?? d.extraKm ?? 12,
    extraHourRate: d.extraHourRate ?? d.extraHour ?? 150,
    deposit: d.deposit,
    fuelPolicy: d.fuelPolicy,
    tollPolicy: d.tollPolicy,
  }))

export const blockSchema = z.object({
  kind: z.enum(['maintenance', 'manual']),
  startsAt: z.number().int().positive(),
  endsAt: z.number().int().positive(),
  note: z.string().trim().max(200).optional(),
})

export const approveBookingSchema = z.object({
  chauffeurName: z.string().trim().min(2).max(80).optional(),
  chauffeurPhone: z.string().trim().min(8).max(20).optional(),
})

export const conditionReportSchema = z
  .object({
    odometerKm: z.number().min(0),
    fuelPercent: z.number().min(0).max(100),
    notes: z.string().trim().max(500).optional(),
    marks: z.string().trim().max(500).optional(),
    checklist: z.array(z.string().trim().max(120)).max(30).optional(),
    photoIds: z.array(objectId).min(1).max(10),
  })
  .transform((d) => {
    const parts = [d.notes ?? d.marks, d.checklist?.length ? `Checklist: ${d.checklist.join(', ')}` : ''].filter(Boolean)
    return {
      odometerKm: d.odometerKm,
      fuelPercent: d.fuelPercent,
      notes: parts.length > 0 ? parts.join('\n').slice(0, 500) : undefined,
      photoIds: d.photoIds,
    }
  })

export const bookingStatusSchema = z.object({
  status: z.enum(['handed_over', 'returned', 'inspected', 'no_show']),
})

export const claimSchema = z.object({
  description: z.string().trim().min(5).max(500),
  amount: z.number().int().min(1),
  photoIds: z.array(objectId).min(1).max(10),
})

export const answerExtSchema = z.object({ isApproved: z.boolean() })

export const verifySchema = z.object({
  status: z.enum(['verified', 'rejected']),
  reason: z.string().trim().max(300).optional(),
})

export const suspendSchema = z.object({
  isSuspended: z.boolean(),
  reason: z.string().trim().max(300).optional(),
})

export const vehicleDecisionSchema = z.object({
  status: z.enum(['approved', 'rejected']),
  revision: z.number().int().min(1),
  reason: z.string().trim().max(300).optional(),
})

export const docDecisionSchema = z.object({
  status: z.enum(['approved', 'rejected']),
  reason: z.string().trim().max(300).optional(),
})

export const claimDecisionSchema = z.object({
  amount: z.number().int().min(0),
  reason: z.string().trim().min(3).max(300),
})

export const complaintDecisionSchema = z.object({
  status: z.enum(['in_review', 'resolved', 'dismissed']),
  resolution: z.string().trim().min(3).max(2000).optional(),
})

export const categoryInputSchema = z.object({
  name: z.string().trim().min(2).max(80),
  description: z.string().trim().min(5).max(400),
  seats: z.string().trim().min(1).max(40),
  isActive: z.boolean().default(true),
})

export const createCategorySchema = categoryInputSchema.extend({
  key: z.string().trim().toLowerCase().regex(/^[a-z][a-z0-9_]{1,40}$/),
})
