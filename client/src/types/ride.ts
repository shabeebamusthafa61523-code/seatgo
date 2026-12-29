import type { VehicleType } from '@/types/driver'

export type PlaceId =
  | 'perinthalmanna'
  | 'manjeri'
  | 'malappuram'
  | 'kozhikode'
  | 'kochi'
  | 'thrissur'

export interface Place {
  id: PlaceId
  name: string
  nameMl: string
  district: string
  /** Longitude, then latitude (matching server/src/data/places.ts). */
  coordinates: [number, number]
  /** Well-known pickup and drop-off points. */
  stops: string[]
}

export interface Vehicle {
  model: string
  type: VehicleType
  colour: string
  plate: string
  /** Seats available to passengers. */
  seats: number
}

export interface Driver {
  id: string
  name: string
  photoUrl?: string
  rating: number
  trips: number
  yearsDriving: number
  languages: string[]
  vehicle: Vehicle
}

export interface Ride {
  id: string
  from: PlaceId
  to: PlaceId
  /** Calendar date in India, YYYY-MM-DD. */
  date: string
  /** Minutes after midnight. */
  departure: number
  durationMin: number
  distanceKm: number
  driver: Driver
  seatsAvailable: number
  baseFare: number
  distanceFare: number
  /** Per seat, in rupees: baseFare + distanceFare. */
  farePerSeat: number
}

export interface RouteSummary {
  from: PlaceId
  to: PlaceId
  distanceKm: number
  durationMin: number
  fareFrom: number
}

/** The search form, where the places may not be chosen yet. */
export interface SearchDraft {
  from: PlaceId | null
  to: PlaceId | null
  date: string
  passengers: number
}

export interface SearchQuery extends SearchDraft {
  from: PlaceId
  to: PlaceId
}

export interface RideFilters {
  /** Rupees per seat. */
  maxFare?: number
  vehicleType?: VehicleType
}
