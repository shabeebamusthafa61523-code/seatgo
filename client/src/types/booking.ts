import type { DriverRideStatus } from '@/types/driver'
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
  /** A request the driver refused counts as cancelled by the driver. */
  cancelledBy?: 'passenger' | 'driver' | 'admin'
  rideStatus: DriverRideStatus
  /** Epoch milliseconds. */
  requestedAt: number
  updatedAt: number
}

export interface CreateBookingInput {
  rideId: string
  seats: number
  pickup: string
  dropoff: string
  /** What was on screen. The API refuses the booking if the driver has changed it since. */
  farePerSeat: number
  departsAt: number
}

/** Bookings can be cancelled until the driver sets off. */
export const canCancel = ({ status, rideStatus }: Booking): boolean =>
  (status === 'requested' || status === 'confirmed') && rideStatus === 'scheduled'
