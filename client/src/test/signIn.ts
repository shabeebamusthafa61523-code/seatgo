import { Axios } from 'axios'
import { vi } from 'vitest'
import { ApiError } from '@/lib/apiError'
import { endSession, login } from '@/services/auth.service'
import type { AuthUser } from '@/types/auth'

/**
 * Signs in through the real login function. Only the answer of the server is replaced, so the
 * session, the stored token and the role checks are those of the app.
 */
export async function signInAs(...roles: AuthUser['roles']): Promise<AuthUser> {
  const user: AuthUser = { id: 'user-1', name: 'Test Person', phone: '+91 98765 43210', roles }
  const request = vi.spyOn(Axios.prototype, 'request').mockResolvedValueOnce({ data: { user, accessToken: 'test-token' } })
  await login({ identifier: user.phone, password: 'test-password' })
  request.mockRestore()
  return user
}

export const signOut = endSession

/** The next attempt to renew the session is refused, as after a long absence. */
export function refuseRefresh(): void {
  vi.spyOn(Axios.prototype, 'request').mockRejectedValueOnce(new ApiError('Sign in again', 401))
}
