import { Schema, model, type Types } from 'mongoose'

export const AUDIT_ACTIONS = [
  'driver.verified',
  'driver.rejected',
  'document.approved',
  'document.rejected',
  'document.accessed',
  'document.deleted',
  'user.suspended',
  'user.reactivated',
  'ride.cancelled',
] as const
export type AuditAction = (typeof AUDIT_ACTIONS)[number]

/** What admins did, and to whom. Entries are only ever added. */
export interface AuditLog {
  admin: Types.ObjectId
  action: AuditAction
  /** ID of the user or ride the action was about. */
  target: Types.ObjectId
  /** Who or what that was at the time. Holds no contact details. */
  summary: string
  reason?: string
  createdAt: Date
}

const auditLogSchema = new Schema<AuditLog>(
  {
    admin: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    action: { type: String, enum: AUDIT_ACTIONS, required: true },
    target: { type: Schema.Types.ObjectId, required: true },
    summary: { type: String, required: true },
    reason: String,
  },
  { timestamps: { createdAt: true, updatedAt: false } },
)

auditLogSchema.index({ createdAt: -1 })

export const AuditLogModel = model<AuditLog>('AuditLog', auditLogSchema)
