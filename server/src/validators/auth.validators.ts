import { z } from 'zod'
import { email, personName, phone } from './common.js'

export const registerSchema = z.object({
  name: personName,
  email,
  phone,
  // The upper limit stops very long passwords from tying up the server while hashing.
  password: z.string().min(10, 'Use at least 10 characters').max(128),
})
export type RegisterInput = z.output<typeof registerSchema>

export const loginSchema = z.object({
  /** Email address or phone number. */
  identifier: z.string().transform((value, context) => {
    const result = value.includes('@') ? email.safeParse(value) : phone.safeParse(value)
    if (result.success) return result.data
    context.addIssue({ code: 'custom', message: 'Enter your email address or phone number' })
    return z.NEVER
  }),
  password: z.string().min(1, 'Enter your password').max(128),
})
export type LoginInput = z.output<typeof loginSchema>
