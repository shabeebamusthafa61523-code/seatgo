import { api } from '@/services/api'
import { useAuthStore } from '@/stores/auth.store'
import type { AuthUser } from '@/types/auth'

/** Adds an unverified driver profile to the signed-in passenger's account. */
export async function becomeDriver(): Promise<void> {
  await api.post('/users/me/driver')
  const { data } = await api.get<AuthUser>('/users/me')
  useAuthStore.getState().setUser(data)
}
