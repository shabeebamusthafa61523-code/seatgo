import { useAuthStore } from '@/stores/auth.store'
import type { PersonalInfo } from '@/types/profile'

const GUEST: PersonalInfo = { name: '', phone: '' }

/**
 * The signed-in person's details, read from their account. Only the ride page still uses this:
 * remove it when bookings use the API, which takes these details from the account itself.
 */
export function useProfileStore<Value>(select: (state: { info: PersonalInfo }) => Value): Value {
  const user = useAuthStore((state) => state.user)
  return select({ info: user ?? GUEST })
}
