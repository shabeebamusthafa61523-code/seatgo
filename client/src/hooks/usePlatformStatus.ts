import { useQuery } from '@tanstack/react-query'
import { api } from '@/services/api'
import type { PlatformSettings } from '@/types/admin'

export type PlatformStatus = Pick<PlatformSettings, 'services' | 'maintenance' | 'support'>

export function usePlatformStatus() {
  return useQuery({
    queryKey: ['platform', 'status'],
    queryFn: async () => (await api.get<PlatformStatus>('/platform/status')).data,
    staleTime: 30_000,
    refetchInterval: 60_000,
    retry: false,
  })
}
