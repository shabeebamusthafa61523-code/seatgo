import type { ClientSession } from 'mongoose'
import {
  NotificationModel,
  type Notification,
  type NotificationDocument,
} from '../models/Notification.js'
import { emitToUser } from '../sockets/index.js'

export type NewNotification = Omit<Notification, 'createdAt' | 'readAt' | 'kind'> &
  Partial<Pick<Notification, 'kind'>>

const LIST_LIMIT = 100

function toNotificationView(notification: NotificationDocument) {
  const { kind, title, body, link, createdAt, readAt } = notification
  return {
    id: notification.id as string,
    kind,
    title,
    body,
    to: link,
    createdAt: createdAt.getTime(),
    read: Boolean(readAt),
  }
}

/** Saves notifications as part of a transaction. Pass the result to pushNotifications after it. */
export function saveNotifications(items: NewNotification[], session?: ClientSession) {
  return NotificationModel.insertMany(items, { session })
}

/** Sends saved notifications to connected clients. */
export function pushNotifications(notifications: NotificationDocument[]): void {
  for (const notification of notifications) {
    emitToUser(notification.user.toString(), 'notification', toNotificationView(notification))
  }
}

export async function notify(items: NewNotification[]): Promise<void> {
  pushNotifications(await saveNotifications(items))
}

export async function listNotifications(user: string) {
  const items = await NotificationModel.find({ user }).sort({ createdAt: -1 }).limit(LIST_LIMIT)
  return items.map(toNotificationView)
}

export async function markRead(user: string, ids: string[]): Promise<void> {
  await NotificationModel.updateMany(
    { _id: { $in: ids }, user, readAt: null },
    { readAt: new Date() },
  )
}
