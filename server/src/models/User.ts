import { Schema, model, type HydratedDocument } from 'mongoose'

export const ROLES = ['passenger', 'driver', 'admin'] as const
export type Role = (typeof ROLES)[number]

export interface User {
  name: string
  email: string
  /** Stored as +91 followed by ten digits. */
  phone: string
  passwordHash: string
  /** One person can both travel and drive, so an account may hold several roles. */
  roles: Role[]
  status: 'active' | 'suspended'
  photoUrl?: string
  createdAt: Date
  updatedAt: Date
}

const userSchema = new Schema<User>(
  {
    name: { type: String, required: true, trim: true, maxlength: 80 },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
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

export type UserDocument = HydratedDocument<User>
export const UserModel = model<User>('User', userSchema)
