import { Schema, model, type Types } from 'mongoose'

/**
 * One signed-in device. Keeping a session in a single document makes rotating and revoking
 * its refresh token atomic.
 */
export interface Session {
  _id: string
  user: Types.ObjectId
  /** SHA-256 of the current refresh token. The token itself is never stored. */
  tokenHash: string
  previousTokenHash?: string
  rotatedAt: Date
  expiresAt: Date
  revokedAt?: Date
}

const sessionSchema = new Schema<Session>(
  {
    _id: { type: String, required: true },
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    tokenHash: { type: String, required: true },
    previousTokenHash: String,
    rotatedAt: { type: Date, required: true },
    expiresAt: { type: Date, required: true },
    revokedAt: Date,
  },
  { timestamps: true },
)

// MongoDB removes each session once it expires.
sessionSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 })

export const SessionModel = model<Session>('Session', sessionSchema)
