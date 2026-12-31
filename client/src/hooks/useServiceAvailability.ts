import { isAvailable, type ServiceId } from '@/config/services'
import { usePlatformStatus } from '@/hooks/usePlatformStatus'

/**
 * - `soon`: this build has no API for the service.
 * - `paused`: an administrator turned it off, or the platform is under maintenance.
 * - `checking`: the platform has not answered yet.
 * - `unknown`: the platform could not be reached. The service's own pages and the server still decide.
 */
export type Availability = 'open' | 'soon' | 'paused' | 'checking' | 'unknown'

/** Combines what the build supports with the live settings of the administrator. */
export function useServiceAvailability(): (service: ServiceId) => Availability {
  const { data: platform, isPending } = usePlatformStatus()

  return (service) => {
    if (!isAvailable(service)) return 'soon'
    if (platform) {
      return platform.maintenance.enabled || !platform.services[service] ? 'paused' : 'open'
    }
    return isPending ? 'checking' : 'unknown'
  }
}
