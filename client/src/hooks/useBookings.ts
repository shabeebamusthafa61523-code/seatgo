import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import * as bookingsService from '@/services/bookings.service'
import type { Booking } from '@/types/booking'


/** The driver's answer arrives through services/live.service. */
export function useBookings() {
  return useQuery({ queryKey: ['bookings', 'list'], queryFn: bookingsService.getBookings })
}

export function useBooking(id: string) {
  return useQuery({
    queryKey: ['bookings', 'detail', id],
    queryFn: () => bookingsService.getBooking(id),
  })
}

function useBookingMutation<Input>(mutationFn: (input: Input) => Promise<Booking>) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn,
    onSuccess: (booking) => {
      queryClient.setQueryData(['bookings', 'detail', booking.id], booking)
    },
    // After a refusal too, which often means that the screen is out of date.
    onSettled: () => {
      for (const key of ['bookings', 'rides']) {
        void queryClient.invalidateQueries({ queryKey: [key] })
      }
    },
  })
}

export const useCreateBooking = () => useBookingMutation(bookingsService.createBooking)
export const useCancelBooking = () => useBookingMutation(bookingsService.cancelBooking)
