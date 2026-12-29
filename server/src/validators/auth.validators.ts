import { z } from 'zod'
import { email, personName, phone } from './common.js'

// The upper limit stops very long passwords from tying up the server while hashing.
const newPassword = z.string().min(10, 'Use at least 10 characters').max(128)

export const registerSchema = z.object({
  name: personName,
  phone,
  email: email.optional(),
  password: newPassword,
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

export const changePasswordSchema = z
  .object({ currentPassword: z.string().min(1, 'Enter your password').max(128), newPassword })
  .refine(({ currentPassword, newPassword }) => currentPassword !== newPassword, {
    path: ['newPassword'],
    message: 'Choose a different password',
  })
export type ChangePasswordInput = z.output<typeof changePasswordSchema>

export const adminPinSchema = z.object({
  pin: z.string().trim().min(4, 'Enter your admin PIN').max(32),
})
export type AdminPinInput = z.output<typeof adminPinSchema>
