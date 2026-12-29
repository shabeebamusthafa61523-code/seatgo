import { api } from '@/services/api'
import type { AppNotification } from '@/types/notification'

export async function getNotifications(): Promise<AppNotification[]> {
  return (await api.get<AppNotification[]>('/notifications')).data
}

export async function markNotificationsRead(ids: string[]): Promise<void> {
  await api.post('/notifications/read', { ids })
}
