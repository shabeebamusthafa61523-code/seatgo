import { findRide, generateRides, getPopularRoutes, getRoutesFrom } from '@/data/rides'
import { addDays, toTimestamp, today } from '@/lib/date'
import { mockRequest } from '@/services/mock'
import { getFreeSeats } from '@/services/mockBookings'
import type { PlaceId, Ride, RouteSummary, SearchQuery } from '@/types/ride'

const NEARBY_LIMIT = 4

const withFreeSeats = (ride: Ride): Ride => ({ ...ride, seatsAvailable: getFreeSeats(ride.id) })
const departsLater = (ride: Ride) => toTimestamp(ride.date, ride.departure) > Date.now()

export function searchRides({ from, to, date, passengers }: SearchQuery): Promise<Ride[]> {
  return mockRequest(
    () =>
      generateRides(from, to, date)
        .filter(departsLater)
        .map(withFreeSeats)
        .filter((ride) => ride.seatsAvailable >= passengers),
    800,
  )
}

export function getRide(id: string): Promise<Ride> {
  return mockRequest(() => {
    const ride = findRide(id)
    if (!ride) throw new Error('This ride is no longer listed.')
    return withFreeSeats(ride)
  })
}

/** The next taxis to leave a place, whatever their destination. */
export function getNearbyRides(from: PlaceId): Promise<Ride[]> {
  return mockRequest(() =>
    [today(), addDays(today(), 1)]
      .flatMap((date) => getRoutesFrom(from).flatMap(({ to }) => generateRides(from, to, date)))
      .filter(departsLater)
      .map(withFreeSeats)
      .filter((ride) => ride.seatsAvailable > 0)
      .sort((a, b) => a.date.localeCompare(b.date) || a.departure - b.departure)
      .slice(0, NEARBY_LIMIT),
  )
}

export function getPopular(): Promise<RouteSummary[]> {
  return mockRequest(getPopularRoutes)
}

export function getDestinations(from: PlaceId): Promise<RouteSummary[]> {
  return mockRequest(() => getRoutesFrom(from), 300)
}
