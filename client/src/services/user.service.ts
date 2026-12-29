import { api } from '@/services/api'
import { useAuthStore } from '@/stores/auth.store'
import type { AuthUser } from '@/types/auth'
import type { PassengerProfile, PersonalInfoInput } from '@/types/profile'

/** Adds an unverified driver profile to the signed-in passenger's account. */
export async function becomeDriver(): Promise<void> {
  await api.post('/users/me/driver')
  const { data } = await api.get<AuthUser>('/users/me')
  useAuthStore.getState().setUser(data)
}

export async function updatePersonalInfo({ email, ...info }: PersonalInfoInput): Promise<void> {
  // Null removes the address.
  const { data } = await api.patch<AuthUser>('/users/me', { ...info, email: email ?? null })
  const { user, setUser } = useAuthStore.getState()
  // Someone else may have signed in from another tab while this was being saved.
  if (user?.id === data.id) setUser(data)
}

export async function updateProfilePhoto(photoUrl: string | null): Promise<void> {
  const { data } = await api.patch<AuthUser>('/users/me', { photoUrl })
  const { user, setUser } = useAuthStore.getState()
  if (user?.id === data.id) setUser(data)
}

/** Signs out every other device. */
export async function changePassword(input: {
  currentPassword: string
  newPassword: string
}): Promise<void> {
  await api.post('/auth/password', input)
}

export async function getPassengerProfile(): Promise<PassengerProfile> {
  return (await api.get<PassengerProfile>('/users/me/passenger')).data
}

/** Saves only the given parts. Each part replaces the stored one completely. */
export async function updatePassengerProfile({
  savedLocations,
  ...changes
}: Partial<PassengerProfile>): Promise<PassengerProfile> {
  const { data } = await api.patch<PassengerProfile>('/users/me/passenger', {
    ...changes,
    // The API gives out the IDs.
    savedLocations: savedLocations?.map(({ label, placeId }) => ({ label, placeId })),
  })
  return data
}
