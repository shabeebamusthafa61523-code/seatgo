import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import * as userService from '@/services/user.service'
import { useAuthStore } from '@/stores/auth.store'
import { useUiStore } from '@/stores/ui.store'
import type { PassengerProfile } from '@/types/profile'

/** The user ID keeps one person's profile from ever being shown to the next. */
const profileKey = (userId: string | undefined) => ['passenger-profile', userId]

/** Language, saved locations and settings. Loads nothing for guests and admins. */
export function usePassengerProfile() {
  const user = useAuthStore((state) => state.user)
  return useQuery({
    queryKey: profileKey(user?.id),
    queryFn: userService.getPassengerProfile,
    // Checked against the current account: signing out reloads whatever is on screen, and that
    // happens before this component knows the person has gone.
    enabled: () => {
      const current = useAuthStore.getState().user
      return current?.id === user?.id && (current?.roles.includes('passenger') ?? false)
    },
  })
}

/**
 * Shows a change at once and undoes it if saving fails. Failures appear as a toast, unless
 * `quiet` is set because the caller shows them itself.
 */
export function useUpdatePassengerProfile({ quiet = false } = {}) {
  const queryClient = useQueryClient()
  const showToast = useUiStore((state) => state.showToast)
  const queryKey = profileKey(useAuthStore((state) => state.user?.id))
  /** With more changes waiting, an answer to this one would briefly undo them on screen. */
  const isLastChange = () => queryClient.isMutating({ mutationKey: queryKey }) === 1

  return useMutation({
    mutationKey: queryKey,
    // One at a time, so that quick changes are stored in the order they were made.
    scope: { id: 'passenger-profile' },
    mutationFn: userService.updatePassengerProfile,
    onMutate: async (changes) => {
      await queryClient.cancelQueries({ queryKey })
      const previous = queryClient.getQueryData<PassengerProfile>(queryKey)
      if (previous) queryClient.setQueryData(queryKey, { ...previous, ...changes })
      return previous
    },
    onSuccess: (profile) => {
      if (isLastChange()) queryClient.setQueryData(queryKey, profile)
    },
    onError: (error, _changes, previous) => {
      queryClient.setQueryData(queryKey, previous)
      if (isLastChange()) void queryClient.invalidateQueries({ queryKey })
      if (!quiet) showToast(error.message)
    },
  })
}

export function useUpdatePersonalInfo() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: userService.updatePersonalInfo,
    // The driver profile shows the same name and phone number.
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['driver', 'profile'] }),
  })
}

export const useChangePassword = () => useMutation({ mutationFn: userService.changePassword })
