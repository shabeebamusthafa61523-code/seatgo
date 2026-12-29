import { Schema, model, type HydratedDocument } from 'mongoose'

export const ROLES = ['passenger', 'driver', 'admin'] as const
export type Role = (typeof ROLES)[number]

export interface User {
  name: string
  email?: string
  /** How people sign in. Stored as +91 followed by ten digits. */
  phone: string
  passwordHash: string
  /** One person can both travel and drive, so an account may hold several roles. */
  roles: Role[]
  status: 'active' | 'suspended'
  photoUrl?: string
  createdAt: Date
  updatedAt: Date
}

/**
 * Unique among accounts that have an address. The name differs from the default, so that it can
 * be built while the older index still exists. See docs/phone-login-migration.md.
 */
export const UNIQUE_EMAIL_INDEX = {
  key: { email: 1 },
  name: 'unique_email',
  unique: true,
  partialFilterExpression: { email: { $type: 'string' } },
} as const

const userSchema = new Schema<User>(
  {
    name: { type: String, required: true, trim: true, maxlength: 80 },
    email: { type: String, lowercase: true, trim: true },
    phone: { type: String, required: true, unique: true, match: /^\+91[6-9]\d{9}$/ },
    // Never loaded unless a query asks for it by name.
    passwordHash: { type: String, required: true, select: false },
    roles: {
      type: [{ type: String, enum: ROLES }],
      required: true,
      validate: { validator: (roles: Role[]) => roles.length > 0, message: 'A role is required' },
    },
    status: { type: String, enum: ['active', 'suspended'], default: 'active', required: true },
    photoUrl: String,
  },
  { timestamps: true },
)

userSchema.index({ roles: 1, createdAt: -1 })
const { key: emailKey, ...emailOptions } = UNIQUE_EMAIL_INDEX
userSchema.index(emailKey, emailOptions)

export type UserDocument = HydratedDocument<User>
export const UserModel = model<User>('User', userSchema)
