import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import * as notificationsService from '@/services/notifications.service'
import { useProfileStore } from '@/stores/profile.store'

/** Notifications the passenger has chosen to see in their settings. */
export function useNotifications() {
  const { rideUpdates, tips } = useProfileStore((state) => state.settings)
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
