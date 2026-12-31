import { Schema, model, type Types } from 'mongoose'

/** Listed on their own, at /admin/goods/audit. */
export const GOODS_AUDIT_ACTIONS = [
  'goods_provider.verified',
  'goods_provider.rejected',
  'goods_provider.suspended',
  'goods_provider.reactivated',
  'goods_vehicle.approved',
  'goods_vehicle.rejected',
  'goods_category.created',
  'goods_category.updated',
  'goods_booking.cancelled',
  'goods_booking.delivered',
  'goods_booking.completed',
  'goods_file.accessed',
  'goods_complaint.updated',
] as const

/** Listed on their own, at /admin/assistance/audit. */
export const ASSISTANCE_AUDIT_ACTIONS = [
  'assistance_provider.verified',
  'assistance_provider.rejected',
  'assistance_provider.suspended',
  'assistance_provider.reactivated',
  'assistance_vehicle.approved',
  'assistance_vehicle.rejected',
  'assistance_service.created',
  'assistance_service.updated',
  'assistance_settings.updated',
  'assistance_request.assigned',
  'assistance_request.cancelled',
  'assistance_request.closed',
  'assistance_file.accessed',
  'assistance_complaint.updated',
] as const

/** Listed on their own, at /admin/rental/audit. */
export const RENTAL_AUDIT_ACTIONS = [
  'rental_operator.verified',
  'rental_operator.rejected',
  'rental_operator.suspended',
  'rental_operator.reactivated',
  'rental_vehicle.approved',
  'rental_vehicle.rejected',
  'rental_settings.updated',
  'rental_booking.cancelled',
  'rental_booking.completed',
  'rental_booking.resolved',
  'rental_file.accessed',
  'rental_complaint.updated',
] as const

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
  'platform_settings.updated',
  ...GOODS_AUDIT_ACTIONS,
  ...ASSISTANCE_AUDIT_ACTIONS,
  ...RENTAL_AUDIT_ACTIONS,
] as const
export type AuditAction = (typeof AUDIT_ACTIONS)[number]

/** What admins did, and to whom. Entries are only ever added. */
export interface AuditLog {
  admin: Types.ObjectId
  action: AuditAction
  /** ID of the user, ride or goods record the action was about. */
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
