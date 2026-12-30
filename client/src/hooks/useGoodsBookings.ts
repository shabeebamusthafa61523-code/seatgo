import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { isFinished } from '@/lib/goods'
import * as goodsBookings from '@/services/goodsBookings.service'
import type { PageQuery } from '@/types/admin'
import type { GoodsBooking, GoodsBookingDraft } from '@/types/goods'

const KEY = ['goods', 'bookings']

/**
 * The API does not announce quotes or progress yet, so an open page asks again. Stops while the
 * tab is hidden.
 */
const REFRESH_MS = 30_000

export function useGoodsBookings(query: PageQuery) {
  return useQuery({
    queryKey: [...KEY, 'list', query],
    queryFn: () => goodsBookings.getBookings(query),
    placeholderData: keepPreviousData,
    refetchInterval: REFRESH_MS,
  })
}

export function useGoodsBooking(id: string) {
  return useQuery({
    queryKey: [...KEY, 'detail', id],
    queryFn: () => goodsBookings.getBooking(id),
    refetchInterval: ({ state }) =>
      state.data && isFinished(state.data.status) ? false : REFRESH_MS,
  })
}

export function useGoodsQuotes(id: string) {
  return useQuery({
    queryKey: [...KEY, 'quotes', id],
    queryFn: () => goodsBookings.getQuotes(id),
    refetchInterval: REFRESH_MS,
  })
}

export function useGoodsComplaints(id: string) {
  return useQuery({
    queryKey: [...KEY, 'complaints', id],
    queryFn: () => goodsBookings.getComplaints(id),
  })
}

/** Always asked again: an old price must not be booked. */
export function useGoodsEstimate(draft: GoodsBookingDraft) {
  return useQuery({
    queryKey: ['goods', 'estimate', draft],
    queryFn: () => goodsBookings.getEstimate(draft),
    staleTime: 0,
    gcTime: 0,
  })
}

function useBookingMutation<Input>(mutationFn: (input: Input) => Promise<GoodsBooking>) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn,
    onSuccess: (booking) => queryClient.setQueryData([...KEY, 'detail', booking.id], booking),
    // After a refusal too, which often means that the screen is out of date.
    onSettled: () => void queryClient.invalidateQueries({ queryKey: KEY }),
  })
}

export const useCreateGoodsBooking = () => useBookingMutation(goodsBookings.createBooking)
export const useCancelGoodsBooking = () => useBookingMutation(goodsBookings.cancelBooking)
export const useConfirmReceipt = () => useBookingMutation(goodsBookings.confirmReceipt)
export const useSelectQuote = () => useBookingMutation(goodsBookings.selectQuote)

export function useCreateGoodsComplaint() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: goodsBookings.createComplaint,
    onSettled: () => void queryClient.invalidateQueries({ queryKey: [...KEY, 'complaints'] }),
  })
}
