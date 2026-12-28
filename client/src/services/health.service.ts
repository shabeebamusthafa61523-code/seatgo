import { api } from '@/services/api'
import type { Health } from '@/types/health'

export async function getHealth(signal?: AbortSignal): Promise<Health> {
  const { data } = await api.get<Health>('/health', { signal })
  return data
}
