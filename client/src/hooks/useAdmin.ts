import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useSearchParams } from 'react-router-dom'
import * as adminService from '@/services/admin.service'
import type { Page, PageQuery } from '@/types/admin'

export const useAdminStats = () =>
  useQuery({ queryKey: ['admin', 'stats'], queryFn: adminService.getStats })
export const useAdminSettings = () =>
  useQuery({ queryKey: ['admin', 'settings'], queryFn: adminService.getSettings })

/** Keeps the filters of a list in the address, so that going back returns to the same place. */
export function useListParams() {
  const [params, setParams] = useSearchParams()
  const page = Number(params.get('page'))

  return {
    page: Number.isInteger(page) && page > 0 ? page : 1,
    get: (name: string) => params.get(name) ?? undefined,
    /** A change to anything but the page starts again from the first one. */
    set: (changes: Record<string, string | undefined>) => {
      const next = new URLSearchParams(params)
      next.delete('page')
      for (const [name, value] of Object.entries(changes)) {
        if (value) next.set(name, value)
        else next.delete(name)
      }
      setParams(next, { replace: true })
    },
  }
}

export function useList<Item, Query extends PageQuery>(
  name: string,
  queryFn: (query: Query) => Promise<Page<Item>>,
  query: Query,
) {
  return useQuery({
    queryKey: ['admin', name, 'list', query],
    queryFn: () => queryFn(query),
    placeholderData: keepPreviousData,
  })
}

type QueryOf<Get extends (query: never) => unknown> = Parameters<Get>[0]

export const useAdminDrivers = (query: PageQuery) =>
  useList('drivers', adminService.getDrivers, query)
export const useAdminUsers = (query: QueryOf<typeof adminService.getUsers>) =>
  useList('users', adminService.getUsers, query)
export const useAdminRides = (query: QueryOf<typeof adminService.getRides>) =>
  useList('rides', adminService.getRides, query)
export const useAdminBookings = (query: PageQuery) =>
  useList('bookings', adminService.getBookings, query)
export const useAudit = (query: PageQuery) => useList('audit', adminService.getAudit, query)

export const useItem = <Item>(name: string, queryFn: (id: string) => Promise<Item>, id: string) =>
  useQuery({ queryKey: ['admin', name, 'detail', id], queryFn: () => queryFn(id) })

export const useAdminDriver = (id: string) => useItem('drivers', adminService.getDriver, id)
export const useAdminUser = (id: string) => useItem('users', adminService.getUser, id)
export const useAdminRide = (id: string) => useItem('rides', adminService.getRide, id)
export const useAdminBooking = (id: string) => useItem('bookings', adminService.getBooking, id)

export function useAdminMutation<Input, Result>(mutationFn: (input: Input) => Promise<Result>) {
  const queryClient = useQueryClient()
  const reload = () => {
    void queryClient.invalidateQueries({ queryKey: ['admin'] })
    void queryClient.invalidateQueries({ queryKey: ['platform', 'status'] })
  }
  return useMutation({
    mutationFn,
    onSuccess: reload,
    // A refusal often means that someone else was faster.
    onError: () => void reload(),
  })
}

export const useReviewDriver = () => useAdminMutation(adminService.reviewDriver)
export const useReviewDocument = () => useAdminMutation(adminService.reviewDocument)
export const useSetUserStatus = () => useAdminMutation(adminService.setUserStatus)
export const useCancelRide = () => useAdminMutation(adminService.cancelRide)
export const useUpdateAdminSettings = () => useAdminMutation(adminService.updateSettings)
