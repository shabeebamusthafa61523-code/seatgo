import { z } from 'zod'
import { VEHICLE_TYPES } from '../models/Vehicle.js'
import { isoDate, objectId, placeId, seats } from './common.js'

export const searchRidesQuery = z
  .object({
    from: placeId.optional(),
    /** An alternative to `from`: rides that start near a point. */
    lat: z.coerce.number().min(-90).max(90).optional(),
    lng: z.coerce.number().min(-180).max(180).optional(),
    radiusKm: z.coerce.number().min(1).max(50).default(10),
    to: placeId,
    date: isoDate,
    passengers: z.coerce.number().pipe(seats).default(1),
    /** Rupees per seat. */
    maxFare: z.coerce.number().int().min(10).max(5000).optional(),
    vehicleType: z.enum(VEHICLE_TYPES).optional(),
  })
  .refine(({ from, lat, lng }) => from || (lat !== undefined && lng !== undefined), {
    path: ['from'],
    message: 'Choose a starting place, or send lat and lng',
  })
  .refine(({ from, to }) => from !== to, { path: ['to'], message: 'Choose a different place' })
export type SearchRidesQuery = z.output<typeof searchRidesQuery>

export const nearbyRidesQuery = z.object({ from: placeId })

export const createBookingSchema = z.object({
  rideId: objectId,
  seats,
  pickup: z.string().trim().min(1).max(80),
  dropoff: z.string().trim().min(1).max(80),
  /** What the passenger saw, to refuse the booking if the driver has changed it since. */
  farePerSeat: z.int().optional(),
  departsAt: z.int().optional(),
})
export type CreateBookingInput = z.output<typeof createBookingSchema>

export const reviewSchema = z.object({
  rating: z.int().min(1).max(5),
  comment: z.string().trim().max(500).default(''),
})
export type ReviewInput = z.output<typeof reviewSchema>

export const markReadSchema = z.object({ ids: z.array(objectId).min(1).max(100) })
