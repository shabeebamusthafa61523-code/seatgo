import { z } from 'zod'
import { DOCUMENT_KINDS } from '../models/DriverDocument.js'
import { LUGGAGE_OPTIONS } from '../models/Ride.js'
import { MAX_SEATS, VEHICLE_TYPES } from '../models/Vehicle.js'
import { today } from '../utils/time.js'
import { httpsUrl, isoDate, objectId, placeId, seats } from './common.js'

export const vehicleSchema = z
  .object({
    type: z.enum(VEHICLE_TYPES),
    model: z.string().trim().min(1).max(40),
    registration: z
      .string()
      .transform((value) => value.toUpperCase().replace(/[\s-]/g, ''))
      .pipe(z.string().regex(/^[A-Z]{2}\d{1,2}[A-Z]{1,3}\d{1,4}$/, 'Use a number like KL 53 M 4182'))
      .transform((value) => value.replace(/^(..)(\d+)([A-Z]+)(\d+)$/, '$1 $2 $3 $4')),
    colour: z.string().trim().min(1).max(20),
    capacity: seats,
    photos: z.array(httpsUrl).max(3).default([]),
  })
  .refine(({ type, capacity }) => capacity <= MAX_SEATS[type], {
    path: ['capacity'],
    message: 'Too many seats for this type of vehicle',
  })
export type VehicleInput = z.output<typeof vehicleSchema>

export const documentSchema = z
  .object({
    kind: z.enum(DOCUMENT_KINDS),
    vehicleId: objectId.optional(),
    documentNumber: z.string().trim().max(40).optional(),
    expiresOn: isoDate.refine((value) => value >= today(), 'This document has expired').optional(),
    fileId: objectId.optional(),
    fileUrl: httpsUrl.optional(),
  })
  .refine(({ fileId, fileUrl }) => Boolean(fileId || fileUrl), {
    path: ['fileId'],
    message: 'Upload a document file or provide a link',
  })
  .refine(({ kind, vehicleId }) => kind === 'driving_licence' || vehicleId, {
    path: ['vehicleId'],
    message: 'Choose the vehicle this document is for',
  })
export type DocumentInput = z.output<typeof documentSchema>

export const publishRideSchema = z
  .object({
    from: placeId,
    to: placeId,
    stops: z.array(placeId).max(3).default([]),
    date: isoDate,
    /** Minutes after midnight, Indian time. */
    departure: z.int().min(0).max(1439),
    vehicleId: objectId,
    totalSeats: seats,
    offeredSeats: seats,
    farePerSeat: z.int().min(10).max(5000),
    luggage: z.enum(LUGGAGE_OPTIONS).default('small'),
    instructions: z.string().trim().max(300).default(''),
  })
  .refine(({ from, to, stops }) => new Set([from, to, ...stops]).size === stops.length + 2, {
    path: ['stops'],
    message: 'Each place can appear only once on a route',
  })
  .refine(({ offeredSeats, totalSeats }) => offeredSeats <= totalSeats, {
    path: ['offeredSeats'],
    message: 'Cannot be more than the total seats',
  })
export type PublishRideInput = z.output<typeof publishRideSchema>
