import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import * as bookingsService from '@/services/bookings.service'
import type { Booking } from '@/types/booking'

/** While a request is pending, check often for the driver's answer. */
const PENDING_REFRESH_MS = 2000

const isPending = (booking: Booking) => booking.status === 'requested'

export function useBookings() {
  return useQuery({
    queryKey: ['bookings', 'list'],
    queryFn: bookingsService.getBookings,
    refetchInterval: ({ state }) => (state.data?.some(isPending) ? PENDING_REFRESH_MS : false),
  })
}

export function useBooking(id: string) {
  return useQuery({
    queryKey: ['bookings', 'detail', id],
    queryFn: () => bookingsService.getBooking(id),
    refetchInterval: ({ state }) =>
      state.data && isPending(state.data) ? PENDING_REFRESH_MS : false,
  })
}

function useBookingMutation<Input>(mutationFn: (input: Input) => Promise<Booking>) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn,
    onSuccess: (booking) => {
      queryClient.setQueryData(['bookings', 'detail', booking.id], booking)
      // Seats, lists and notifications all depend on bookings.
      for (const key of ['bookings', 'rides', 'notifications']) {
        void queryClient.invalidateQueries({ queryKey: [key] })
      }
    },
  })
}

export const useCreateBooking = () => useBookingMutation(bookingsService.createBooking)
export const useCancelBooking = () => useBookingMutation(bookingsService.cancelBooking)
