import { z } from 'zod'
import { VERIFICATION_STATUSES } from '../models/DriverProfile.js'
import { ROLES } from '../models/User.js'
import { pageQuery } from './common.js'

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

export const userStatusSchema = z.object({ status: z.enum(['active', 'suspended']) })

export const listDriversQuery = pageQuery.extend({
  status: z.enum(VERIFICATION_STATUSES).default('pending'),
})
export const listUsersQuery = pageQuery.extend({ role: z.enum(ROLES).optional() })
