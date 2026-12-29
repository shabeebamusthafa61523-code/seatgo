import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { usePassengerProfile } from '@/hooks/useProfile'
import * as notificationsService from '@/services/notifications.service'
import type { Settings } from '@/types/profile'

/** Used for guests, and until the settings have loaded. */
const SHOW_ALL: Settings = { rideUpdates: true, tips: true }

/** Notifications the passenger has chosen to see in their settings. */
export function useNotifications() {
  const { rideUpdates, tips } = usePassengerProfile().data?.settings ?? SHOW_ALL
  const query = useQuery({
    queryKey: ['notifications'],
    queryFn: notificationsService.getNotifications,
    refetchInterval: 10_000,
  })
  const items = query.data?.filter(({ kind }) => (kind === 'ride' ? rideUpdates : tips))
  return { ...query, items, unreadCount: items?.filter((item) => !item.read).length ?? 0 }
}

export function useMarkNotificationsRead() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: notificationsService.markNotificationsRead,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['notifications'] }),
  })
}
