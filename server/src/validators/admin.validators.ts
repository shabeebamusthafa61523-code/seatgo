import { z } from 'zod'
import { BOOKING_STATUSES } from '../models/Booking.js'
import { VERIFICATION_STATUSES } from '../models/DriverProfile.js'
import { RIDE_STATUSES } from '../models/Ride.js'
import { ROLES } from '../models/User.js'
import { isoDate, pageQuery } from './common.js'

const reason = z.string().trim().min(3, 'Give a reason').max(300)

export const reviewDocumentSchema = z.discriminatedUnion('status', [
  z.object({ status: z.literal('approved') }),
  z.object({ status: z.literal('rejected'), reason }),
])
export type ReviewDocumentInput = z.output<typeof reviewDocumentSchema>

export const reviewDriverSchema = z.discriminatedUnion('status', [
  z.object({ status: z.literal('verified') }),
  z.object({ status: z.literal('rejected'), reason }),
])
export type ReviewDriverInput = z.output<typeof reviewDriverSchema>

export const userStatusSchema = z.object({
  status: z.enum(['active', 'suspended']),
  reason: reason.optional(),
})
export type UserStatusInput = z.output<typeof userStatusSchema>

export const cancelRideSchema = z.object({ reason })

const search = z.string().trim().max(80).optional()

export const listDriversQuery = pageQuery.extend({
  status: z.enum(VERIFICATION_STATUSES).default('pending'),
})
export const listUsersQuery = pageQuery.extend({
  role: z.enum(ROLES).optional(),
  status: z.enum(['active', 'suspended']).optional(),
  /** Part of a name, or at least four digits of a phone number. */
  search,
})
export type ListUsersQuery = z.output<typeof listUsersQuery>

export const listRidesQuery = pageQuery.extend({
  status: z.enum(RIDE_STATUSES).optional(),
  date: isoDate.optional(),
  /** Part of the driver's name. */
  search,
})
export type ListRidesQuery = z.output<typeof listRidesQuery>

export const listBookingsQuery = pageQuery.extend({
  status: z.enum(BOOKING_STATUSES).optional(),
  /** A booking ID, or part of the passenger's name. */
  search,
})
export type ListBookingsQuery = z.output<typeof listBookingsQuery>

const optionalEmail = z
  .string()
  .trim()
  .max(120)
  .refine((value) => value === '' || z.string().email().safeParse(value).success, 'Enter a valid email')

export const platformSettingsSchema = z
  .object({
    services: z
      .object({
        rides: z.boolean().optional(),
        goods: z.boolean().optional(),
        rental: z.boolean().optional(),
        assistance: z.boolean().optional(),
      })
      .optional(),
    maintenance: z
      .object({
        enabled: z.boolean().optional(),
        message: z.string().trim().max(300).optional(),
      })
      .optional(),
    support: z
      .object({
        phone: z.string().trim().max(20).optional(),
        email: optionalEmail.optional(),
        whatsapp: z.string().trim().max(120).optional(),
        emergencyPhone: z.string().trim().max(20).optional(),
      })
      .optional(),
    termsVersion: z.string().trim().min(1).max(20).optional(),
  })
  .refine(
    (data) => !data.maintenance?.enabled || Boolean(data.maintenance.message?.trim()),
    { message: 'Enter a maintenance message when enabling maintenance mode.', path: ['maintenance', 'message'] },
  )
export type PlatformSettingsInput = z.output<typeof platformSettingsSchema>
