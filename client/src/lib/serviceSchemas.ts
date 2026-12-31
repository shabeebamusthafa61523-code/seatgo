import { z } from 'zod'
import type { FormField } from '@/components/service/SchemaForm'

/** Rules used by several forms. The API must check all of them again. */
export const requiredText = (message: string, max = 300, min = 2) =>
  z.string({ error: message }).min(min, message).max(max, `Use at most ${max} characters`)
export const optionalText = (max = 300) =>
  z.string().max(max, `Use at most ${max} characters`).optional()
export const rupees = (message = 'Enter an amount in rupees') =>
  z.number({ error: message }).int('Use whole rupees').min(0, message).max(10_000_000, 'This is too much')
export const wholeNumber = (message: string, min = 0, max = 1_000_000) =>
  z.number({ error: message }).int(message).min(min, message).max(max, message)
export const phone = z
  .string({ error: 'Enter a mobile number' })
  .transform((value) => value.replace(/[\s().-]/g, ''))
  .pipe(z.string().regex(/^(?:\+91|0091|91|0)?[6-9]\d{9}$/, 'Enter a 10-digit Indian mobile number'))
export const registration = z
  .string({ error: 'Enter the number plate' })
  .transform((value) => value.toUpperCase().replace(/[\s-]/g, ''))
  .pipe(z.string().regex(/^[A-Z]{2}\d{1,2}[A-Z]{0,3}\d{1,4}$/, 'Enter a number like KL 53 M 4182'))
export const choice = (message: string) => z.string({ error: message }).min(1, message)
export const isoDate = (message: string) =>
  z.string({ error: message }).regex(/^\d{4}-\d{2}-\d{2}$/, message)

export const reasonSchema = z.object({ reason: requiredText('Give a reason', 300, 3) })
export const REASON: FormField[] = [
  { name: 'reason', label: 'Reason', type: 'textarea', maxLength: 300 },
]
export const resolutionSchema = z.object({ resolution: requiredText('Write an answer', 2000, 3) })
export const RESOLUTION: FormField[] = [
  { name: 'resolution', label: 'Your answer', type: 'textarea', maxLength: 2000 },
]

export const reviewSchema = z.object({
  rating: wholeNumber('Choose 1 to 5 stars', 1, 5),
  comment: optionalText(1000),
})
export const complaintSchema = z.object({
  category: choice('Choose what it is about'),
  description: requiredText('Tell us what happened, in at least 10 characters', 2000, 10),
})
