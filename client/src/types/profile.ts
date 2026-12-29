import type { PlaceId } from '@/types/ride'

export type Language = 'en' | 'ml' | 'hi'

/** Kept on the account itself, unlike the rest of the profile. */
export interface PersonalInfo {
  name: string
  phone: string
  email?: string
}

export interface PersonalInfoInput extends PersonalInfo {
  /** Needed only when the phone number changes. */
  currentPassword?: string
}

export interface SavedLocation {
  /** Changes whenever the list is saved, because the API replaces the whole list. */
  id: string
  label: string
  placeId: PlaceId
}

export interface Settings {
  rideUpdates: boolean
  tips: boolean
}

export interface PassengerProfile {
  language: Language
  savedLocations: SavedLocation[]
  settings: Settings
}
