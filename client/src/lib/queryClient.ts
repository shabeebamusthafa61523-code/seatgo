import { QueryClient } from '@tanstack/react-query'

export const queryClient = new QueryClient({
  defaultOptions: {
    // 'always' lets a request fail offline, so screens show an error instead of loading forever.
    queries: { retry: 1, staleTime: 30_000, networkMode: 'always' },
    mutations: { networkMode: 'always' },
  },
})
