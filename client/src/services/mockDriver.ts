import { PASSENGERS, createDriverData, type DriverData } from '@/data/driverDemo'
import { getPlace } from '@/data/places'
import { departsAt } from '@/lib/driverRide'
import { readStorage, writeStorage } from '@/services/mock'
import type { BookingRequest, DriverRide, DriverRideRecord } from '@/types/driver'

export const DRIVER_KEY = 'seatgo-driver'

/** How long after posting a ride the simulated passenger asks for a seat. */
const DEMO_REQUEST_DELAY_MS = 10_000

export function saveDriverData(data: DriverData): void {
  writeStorage(DRIVER_KEY, data)
}

export function loadDriverData(): DriverData {
  const stored = readStorage<DriverData>(DRIVER_KEY)
  const data = stored ?? createDriverData()
  const hasNewRequests = addDemoRequests(data)
  if (!stored || hasNewRequests) saveDriverData(data)
  return data
}

/** Sends one simulated request to each new ride, so the booking flow can be tried out. */
function addDemoRequests({ rides, requests }: DriverData): boolean {
  const waiting = rides.filter(
    (ride) =>
      ride.status === 'scheduled' &&
      Date.now() < departsAt(ride) &&
      Date.now() >= ride.createdAt + DEMO_REQUEST_DELAY_MS &&
      !requests.some(({ rideId }) => rideId === ride.id),
  )
  for (const ride of waiting) {
    requests.push({
      id: crypto.randomUUID(),
      rideId: ride.id,
      passenger: PASSENGERS[requests.length % PASSENGERS.length],
      pickup: getPlace(ride.from).stops[0],
      dropoff: getPlace(ride.to).stops[0],
      seats: Math.min(2, ride.offeredSeats),
      requestedAt: Date.now(),
      status: 'pending',
    })
  }
  return waiting.length > 0
}

export function withTotals(ride: DriverRideRecord, { requests }: DriverData): DriverRide {
  const own = requests.filter(({ rideId }) => rideId === ride.id)
  const bookedSeats = own
    .filter(({ status }) => status === 'accepted')
    .reduce((total, { seats }) => total + seats, 0)
  return {
    ...ride,
    bookedSeats,
    availableSeats: ride.offeredSeats - bookedSeats,
    pendingRequests: own.filter(({ status }) => status === 'pending').length,
    earnings: bookedSeats * ride.farePerSeat,
  }
}

export function listRequests(data: DriverData): BookingRequest[] {
  return data.requests.flatMap((request) => {
    const ride = data.rides.find(({ id }) => id === request.rideId)
    return ride ? [{ ...request, ride: withTotals(ride, data) }] : []
  })
}
