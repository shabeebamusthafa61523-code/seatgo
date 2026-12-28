import { findRide, generateRides } from '@/data/rides'
import { getPlace } from '@/data/places'
import { addDays, toTimestamp, today } from '@/lib/date'
import { readStorage, writeStorage } from '@/services/mock'
import type { Booking, BookingStatus } from '@/types/booking'
import type { PlaceId } from '@/types/ride'

export const BOOKINGS_KEY = 'seatgo-bookings'

/** How long the simulated driver takes to accept a request. */
const ACCEPT_DELAY_MS = 8000

/** Moves a stored booking forward in time: requested, then confirmed, then completed. */
function resolveStatus(booking: Booking): Booking {
  if (booking.status === 'cancelled') return booking

  const { date, departure, durationMin } = booking.ride
  const arrivesAt = toTimestamp(date, departure + durationMin)
  if (Date.now() >= arrivesAt) return { ...booking, status: 'completed', updatedAt: arrivesAt }

  const acceptedAt = booking.requestedAt + ACCEPT_DELAY_MS
  if (booking.status === 'requested' && Date.now() >= acceptedAt) {
    return { ...booking, status: 'confirmed', updatedAt: acceptedAt }
  }
  return booking
}

function createSample(
  id: string,
  [from, to]: [PlaceId, PlaceId],
  dayOffset: number,
  seats: number,
  status: BookingStatus,
): Booking {
  const date = addDays(today(), dayOffset)
  const rides = generateRides(from, to, date)
  const ride = rides.find((item) => item.seatsAvailable >= seats) ?? rides[0]
  const requestedAt = Math.min(Date.now(), toTimestamp(date, ride.departure)) - 20 * 3_600_000
  return {
    id,
    ride,
    seats: Math.min(seats, ride.seatsAvailable),
    pickup: getPlace(from).stops[0],
    dropoff: getPlace(to).stops[0],
    passenger: { name: 'Anjali Das', phone: '+91 90000 12345' },
    status,
    requestedAt,
    updatedAt: requestedAt + ACCEPT_DELAY_MS,
  }
}

export function loadBookings(): Booking[] {
  let bookings = readStorage<Booking[]>(BOOKINGS_KEY)
  if (!bookings) {
    bookings = [
      createSample('SG4K7P2M', ['perinthalmanna', 'kozhikode'], 2, 2, 'confirmed'),
      createSample('SG8R3W6T', ['thrissur', 'kochi'], -3, 1, 'completed'),
      createSample('SG2H9X5B', ['manjeri', 'perinthalmanna'], -9, 2, 'completed'),
      createSample('SG6N1V8D', ['malappuram', 'thrissur'], -5, 1, 'cancelled'),
    ]
    writeStorage(BOOKINGS_KEY, bookings)
  }
  return bookings.map(resolveStatus)
}

export function saveBookings(bookings: Booking[]): void {
  writeStorage(BOOKINGS_KEY, bookings)
}

/** Seats still free on a ride after this passenger's own active bookings. */
export function getFreeSeats(rideId: string): number {
  const taken = loadBookings()
    .filter(({ ride, status }) => ride.id === rideId && status !== 'cancelled')
    .reduce((total, { seats }) => total + seats, 0)
  return Math.max(0, (findRide(rideId)?.seatsAvailable ?? 0) - taken)
}
