import { isObjectIdOrHexString } from 'mongoose'
import { z } from 'zod'
import { PLACE_IDS } from '../data/places.js'

export const objectId = z.string().refine(isObjectIdOrHexString, 'Not a valid ID')
export const placeId = z.enum(PLACE_IDS, 'Not a place SeatGo covers')
export const isoDate = z.iso.date('Use the format YYYY-MM-DD')
export const httpsUrl = z.url({ protocol: /^https$/, error: 'Must be an https link' }).max(2000)
export const seats = z.int().min(1).max(12)
export const personName = z.string().trim().min(2, 'Enter your name').max(80)

export const email = z
  .string()
  .trim()
  .toLowerCase()
  .max(254)
  .pipe(z.email('Enter a valid email address'))

/** Accepts common ways of writing an Indian mobile number and stores +91XXXXXXXXXX. */
export const phone = z
  .string()
  .transform((value) => value.replace(/[\s().-]/g, ''))
  .pipe(
    z.string().regex(/^(?:\+91|0091|91|0)?[6-9]\d{9}$/, 'Enter a 10-digit Indian mobile number'),
  )
  .transform((value) => `+91${value.slice(-10)}`)

export const idParams = z.object({ id: objectId })
export const bookingParams = z.object({
  code: z.string().regex(/^SG[A-Z0-9]{6}$/, 'Not a valid booking ID'),
})

export const pageQuery = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
})
export type PageQuery = z.output<typeof pageQuery>
