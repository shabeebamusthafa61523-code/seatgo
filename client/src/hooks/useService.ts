import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { callEndpoint, type Endpoint, type PathParams } from '@/services/contract'

interface QueryOptions<Output> {
  enabled?: boolean
  /** Asks again after this time while the page is visible, or never when false. */
  refreshMs?: number | ((data: Output | undefined) => number | false)
}

export function useServiceQuery<Output, Query = void>(
  endpoint: Endpoint<Output, Query>,
  params?: PathParams,
  query?: Query,
  { enabled = true, refreshMs }: QueryOptions<Output> = {},
) {
  return useQuery({
    // The service comes first, so a change or a live update reloads all of its screens.
    queryKey: [endpoint.service, endpoint.path, params, query],
    queryFn: () => callEndpoint(endpoint, params, query),
    enabled,
    // Only for another page or filter of the same list, never for another item.
    placeholderData: query === undefined ? undefined : keepPreviousData,
    refetchInterval: ({ state }) =>
      typeof refreshMs === 'function' ? refreshMs(state.data) : (refreshMs ?? false),
  })
}

/** Returns a function that sends the change and waits until the screens show it. */
export function useServiceAction<Output, Body = void>(endpoint: Endpoint<Output, Body>) {
  const client = useQueryClient()
  const { mutateAsync } = useMutation({
    mutationFn: ({ params, body }: { params?: PathParams; body?: Body }) =>
      callEndpoint(endpoint, params, body),
    // After a refusal too, which often means that the screen is out of date.
    onSettled: () => client.invalidateQueries({ queryKey: [endpoint.service] }),
  })
  return (params?: PathParams, body?: Body) => mutateAsync({ params, body })
}
