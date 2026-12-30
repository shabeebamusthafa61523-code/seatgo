import { Schema, model, type HydratedDocument, type Types } from 'mongoose'

export interface Notification {
  user: Types.ObjectId
  kind: 'ride' | 'goods' | 'account' | 'tip'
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
    kind: { type: String, enum: ['ride', 'goods', 'account', 'tip'], default: 'ride' },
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
