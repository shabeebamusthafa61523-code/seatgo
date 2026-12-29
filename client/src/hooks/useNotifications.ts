import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { usePassengerProfile } from '@/hooks/useProfile'
import * as notificationsService from '@/services/notifications.service'
import { useAuthStore } from '@/stores/auth.store'
import type { AppNotification } from '@/types/notification'
import type { Settings } from '@/types/profile'

/** Used for admins, and until the settings have loaded. */
const SHOW_ALL: Settings = { rideUpdates: true, tips: true }

/** The settings are about travelling. News about an account or a driver's own rides always shows. */
function isWanted({ kind, to }: AppNotification, { rideUpdates, tips }: Settings): boolean {
  if (kind === 'account' || to.startsWith('/driver')) return true
  return kind === 'ride' ? rideUpdates : tips
}

/** Notifications the person has chosen to see. New ones arrive through services/live.service. */
export function useNotifications() {
  const settings = usePassengerProfile().data?.settings ?? SHOW_ALL
  const userId = useAuthStore((state) => state.user?.id)
  const query = useQuery({
    queryKey: ['notifications'],
    queryFn: notificationsService.getNotifications,
    // Checked against the current account, for the same reason as in usePassengerProfile.
    enabled: () => {
      const currentId = useAuthStore.getState().user?.id
      return currentId !== undefined && currentId === userId
    },
  })
  const items = query.data?.filter((item) => isWanted(item, settings))
  return { ...query, items, unreadCount: items?.filter((item) => !item.read).length ?? 0 }
}

export function useMarkNotificationsRead() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: notificationsService.markNotificationsRead,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['notifications'] }),
  })
}
