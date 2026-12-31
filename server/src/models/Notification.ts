import { Schema, model, type HydratedDocument, type Types } from 'mongoose'

export const NOTIFICATION_KINDS = ['ride', 'goods', 'assistance', 'rental', 'account', 'tip'] as const
export type NotificationKind = (typeof NOTIFICATION_KINDS)[number]

export interface Notification {
  user: Types.ObjectId
  kind: NotificationKind
  title: string
  body: string
  /** Client route to open. */
  link: string
  readAt?: Date
  createdAt: Date
}

const notificationSchema = new Schema<Notification>(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    kind: { type: String, enum: NOTIFICATION_KINDS, default: 'ride' },
    title: { type: String, required: true },
    body: { type: String, required: true },
    link: { type: String, required: true },
    readAt: Date,
  },
  { timestamps: true },
)

notificationSchema.index({ user: 1, createdAt: -1 })

export type NotificationDocument = HydratedDocument<Notification>
export const NotificationModel = model<Notification>('Notification', notificationSchema)
