import type { Ride } from '@/types/ride'

export type BookingStatus = 'requested' | 'confirmed' | 'completed' | 'cancelled'

export interface Booking {
  id: string
  ride: Ride
  seats: number
  pickup: string
  dropoff: string
  passenger: { name: string; phone: string }
  status: BookingStatus
  /** Epoch milliseconds. */
  requestedAt: number
  updatedAt: number
}

export interface CreateBookingInput {
  rideId: string
  seats: number
  pickup: string
  dropoff: string
  passenger: Booking['passenger']
}
