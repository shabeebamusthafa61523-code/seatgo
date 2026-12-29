import { api } from '@/services/api'
import type { Booking, CreateBookingInput } from '@/types/booking'

export async function getBookings(): Promise<Booking[]> {
  return (await api.get<Booking[]>('/bookings')).data
}

export async function getBooking(id: string): Promise<Booking> {
  return (await api.get<Booking>(`/bookings/${id}`)).data
}

/** The API takes the passenger's name and phone number from their account. */
export async function createBooking(input: CreateBookingInput): Promise<Booking> {
  return (await api.post<Booking>('/bookings', input)).data
}

export async function cancelBooking(id: string): Promise<Booking> {
  return (await api.post<Booking>(`/bookings/${id}/cancel`)).data
}
