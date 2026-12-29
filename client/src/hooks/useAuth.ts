import { useMutation } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import * as authService from '@/services/auth.service'
import { becomeDriver } from '@/services/user.service'
import type { RegisterInput } from '@/types/auth'

export const useLogin = () => useMutation({ mutationFn: authService.login })

export const useRegister = () =>
  useMutation({
    mutationFn: ({ role, ...input }: RegisterInput & { role: 'passenger' | 'driver' }) =>
      authService.register(role, input),
  })

export const useBecomeDriver = () => useMutation({ mutationFn: becomeDriver })

/** Goes to the home page after signing out, or on to `redirectTo`. */
export function useLogout(redirectTo = '/') {
  const navigate = useNavigate()
  return useMutation({
    mutationFn: async () => {
      await authService.logout()
      // Leave the protected page first, or its guard would ask to sign in again. flushSync makes
      // sure the page is really gone before the session is.
      await navigate('/', { flushSync: true })
      authService.endSession()
      // Only now: the sign-in page sends anyone who is still signed in back home.
      if (redirectTo !== '/') await navigate(redirectTo, { replace: true })
    },
  })
}
