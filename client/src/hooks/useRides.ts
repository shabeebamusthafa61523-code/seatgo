import { useQuery } from '@tanstack/react-query'
import * as ridesService from '@/services/rides.service'
import type { PlaceId, SearchQuery } from '@/types/ride'

export function useRideSearch(query: SearchQuery | null) {
  return useQuery({
    queryKey: ['rides', 'search', query],
    queryFn: () => ridesService.searchRides(query!),
    enabled: query !== null,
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

export function usePopularRoutes() {
  return useQuery({ queryKey: ['routes', 'popular'], queryFn: ridesService.getPopular })
}

export function useDestinations(from: PlaceId) {
  return useQuery({
    queryKey: ['routes', 'from', from],
    queryFn: () => ridesService.getDestinations(from),
  })
}
