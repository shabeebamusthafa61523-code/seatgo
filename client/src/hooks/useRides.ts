import { hashKey, useQuery } from '@tanstack/react-query'
import * as ridesService from '@/services/rides.service'
import type { PlaceId, RideFilters, SearchQuery } from '@/types/ride'

export function useRideSearch(query: SearchQuery, filters: RideFilters) {
  return useQuery({
    queryKey: ['rides', 'search', query, filters],
    queryFn: () => ridesService.searchRides({ ...query, ...filters }),
    // Changing a filter keeps the list on screen. A new search starts empty.
    placeholderData: (previous, previousQuery) =>
      previousQuery && hashKey([previousQuery.queryKey[2]]) === hashKey([query])
        ? previous
        : undefined,
  })
}

export function useRide(id: string) {
  return useQuery({
    queryKey: ['rides', 'detail', id],
    queryFn: () => ridesService.getRide(id),
  })
}

export function useNearbyRides(from: PlaceId) {
  return useQuery({
    queryKey: ['rides', 'nearby', from],
    queryFn: () => ridesService.getNearbyRides(from),
  })
}
