import { findRide } from '@/data/rides'
import { toTimestamp } from '@/lib/date'
import { mockRequest } from '@/services/mock'
import { getFreeSeats, loadBookings, saveBookings } from '@/services/mockBookings'
import type { Booking, CreateBookingInput } from '@/types/booking'

const ID_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'

function createId(): string {
  const values = crypto.getRandomValues(new Uint8Array(6))
  return `SG${Array.from(values, (value) => ID_CHARS[value % ID_CHARS.length]).join('')}`
}

export function getBookings(): Promise<Booking[]> {
  return mockRequest(loadBookings, 400)
}

export function getBooking(id: string): Promise<Booking> {
  return mockRequest(() => {
    const booking = loadBookings().find((item) => item.id === id)
    if (!booking) throw new Error('We could not find this booking.')
    return booking
  }, 400)
}

export function createBooking({ rideId, ...details }: CreateBookingInput): Promise<Booking> {
  return mockRequest(() => {
    const ride = findRide(rideId)
    if (!ride) throw new Error('This ride is no longer listed.')
    if (toTimestamp(ride.date, ride.departure) <= Date.now()) {
      throw new Error('This taxi has already left. Please choose another ride.')
    }
    if (getFreeSeats(rideId) < details.seats) {
      throw new Error('Those seats were just taken. Please choose fewer seats.')
    }

    const now = Date.now()
    const booking: Booking = {
      ...details,
      id: createId(),
      ride,
      status: 'requested',
      requestedAt: now,
      updatedAt: now,
    }
    saveBookings([booking, ...loadBookings()])
    return booking
  }, 900)
}

export function cancelBooking(id: string): Promise<Booking> {
  return mockRequest(() => {
    const bookings = loadBookings()
    const booking = bookings.find((item) => item.id === id)
    if (!booking) throw new Error('We could not find this booking.')
    if (booking.status === 'completed') throw new Error('Completed rides cannot be cancelled.')

    const cancelled: Booking = { ...booking, status: 'cancelled', updatedAt: Date.now() }
    saveBookings(bookings.map((item) => (item.id === id ? cancelled : item)))
    return cancelled
  }, 700)
}
