import { api } from '@/services/api'
import type { PlaceId, Ride, RideFilters, SearchQuery } from '@/types/ride'

export async function searchRides(query: SearchQuery & RideFilters): Promise<Ride[]> {
  return (await api.get<Ride[]>('/rides/search', { params: query })).data
}

export async function getRide(id: string): Promise<Ride> {
  return (await api.get<Ride>(`/rides/${id}`)).data
}

/** The next taxis to leave a place, whatever their destination. */
export async function getNearbyRides(from: PlaceId): Promise<Ride[]> {
  return (await api.get<Ride[]>('/rides/nearby', { params: { from } })).data
}
