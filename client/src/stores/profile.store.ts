import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { PlaceId } from '@/types/ride'

export type Language = 'en' | 'ml' | 'hi'

export interface PersonalInfo {
  name: string
  phone: string
  email: string
}

export interface SavedLocation {
  id: string
  label: string
  placeId: PlaceId
}

export interface Settings {
  rideUpdates: boolean
  tips: boolean
}

interface ProfileState {
  info: PersonalInfo
  language: Language
  savedLocations: SavedLocation[]
  settings: Settings
  updateInfo: (info: PersonalInfo) => void
  setLanguage: (language: Language) => void
  addLocation: (location: Omit<SavedLocation, 'id'>) => void
  removeLocation: (id: string) => void
  updateSettings: (settings: Partial<Settings>) => void
}

/** A demo passenger kept in this browser. It is not a signed-in account. */
export const useProfileStore = create<ProfileState>()(
  persist(
    (set) => ({
      info: { name: 'Anjali Das', phone: '+91 90000 12345', email: 'anjali@example.com' },
      language: 'en',
      savedLocations: [
        { id: 'home', label: 'Home', placeId: 'perinthalmanna' },
        { id: 'work', label: 'Work', placeId: 'kozhikode' },
      ],
      settings: { rideUpdates: true, tips: true },
      updateInfo: (info) => set({ info }),
      setLanguage: (language) => set({ language }),
      addLocation: (location) =>
        set(({ savedLocations }) => ({
          savedLocations: [...savedLocations, { ...location, id: crypto.randomUUID() }],
        })),
      removeLocation: (id) =>
        set(({ savedLocations }) => ({
          savedLocations: savedLocations.filter((location) => location.id !== id),
        })),
      updateSettings: (settings) =>
        set((state) => ({ settings: { ...state.settings, ...settings } })),
    }),
    { name: 'seatgo-profile' },
  ),
)
