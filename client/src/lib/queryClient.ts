import { QueryClient } from '@tanstack/react-query'
import { isTemporary } from '@/lib/apiError'

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: (failures, error) => failures < 1 && isTemporary(error),
      staleTime: 30_000,
      // 'always' lets a request fail offline, so screens show an error instead of loading forever.
      networkMode: 'always',
    },
    // Never repeated automatically: the first attempt may have worked.
    mutations: { networkMode: 'always' },
  },
})
