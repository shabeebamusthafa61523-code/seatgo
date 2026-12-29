import { z } from 'zod'
import { LANGUAGES } from '../models/PassengerProfile.js'
import { today } from '../utils/time.js'
import { email, httpsUrl, isoDate, personName, phone, placeId } from './common.js'

export const updateUserSchema = z
  .object({
    name: personName,
    /** Null removes it. */
    email: email.nullable(),
    phone,
    photoUrl: httpsUrl.nullable(),
    /** Needed only to change the phone number, because that is how people sign in. */
    currentPassword: z.string().min(1, 'Enter your password').max(128),
  })
  .partial()
export type UpdateUserInput = z.output<typeof updateUserSchema>

export const updatePassengerSchema = z
  .object({
    language: z.enum(LANGUAGES),
    savedLocations: z
      .array(z.object({ label: z.string().trim().min(1).max(24), placeId }))
      .max(10),
    settings: z.object({ rideUpdates: z.boolean(), tips: z.boolean() }),
  })
  .partial()
export type UpdatePassengerInput = z.output<typeof updatePassengerSchema>

const licence = z.object({
  number: z
    .string()
    .transform((value) => value.replace(/\s/g, '').toUpperCase())
    .pipe(z.string().regex(/^[A-Z]{2}\d{13}$/, 'Two letters, then 13 digits'))
    .transform((value) => `${value.slice(0, 4)} ${value.slice(4)}`),
  vehicleClass: z.string().trim().min(1).max(30),
  expiresOn: isoDate.refine((value) => value >= today(), 'This licence has expired'),
})

export const updateDriverSchema = z
  .object({
    licence,
    yearsDriving: z.int().min(0).max(70),
    languages: z.array(z.string().trim().min(1).max(30)).min(1).max(8),
  })
  .partial()
export type UpdateDriverInput = z.output<typeof updateDriverSchema>
