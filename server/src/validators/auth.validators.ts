import { z } from 'zod'
import { email, personName, phone } from './common.js'

export const registerSchema = z.object({
  name: personName,
  phone,
  email: email.optional(),
  // The upper limit stops very long passwords from tying up the server while hashing.
  password: z.string().min(10, 'Use at least 10 characters').max(128),
})
export type RegisterInput = z.output<typeof registerSchema>

export const loginSchema = z.object({
  /** Phone number. Email addresses still work, for accounts made before phone sign-in. */
  identifier: z.string().transform((value, context) => {
    const result = value.includes('@') ? email.safeParse(value) : phone.safeParse(value)
    if (result.success) return result.data
    for (const { message } of result.error.issues) context.addIssue({ code: 'custom', message })
    return z.NEVER
  }),
  password: z.string().min(1, 'Enter your password').max(128),
})
export type LoginInput = z.output<typeof loginSchema>
