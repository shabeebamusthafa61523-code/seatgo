/** Services whose API may still be missing. */
export type ServiceName = 'assistance' | 'rental'

/** Whether the API of a service exists. Read on every call, so tests can change it. */
export function isConnected(service: ServiceName): boolean {
  const flag =
    service === 'assistance' ? import.meta.env.VITE_ASSISTANCE_API : import.meta.env.VITE_RENTAL_API
  return flag === 'on'
}

/** Sample data is for designing screens. A build never has it, whatever the setting. */
export function usesSamples(service: ServiceName): boolean {
  return import.meta.env.DEV && import.meta.env.VITE_SERVICE_SAMPLES === 'on' && !isConnected(service)
}

export const isServiceOpen = (service: ServiceName) => isConnected(service) || usesSamples(service)

export type ServiceId = 'rides' | 'goods' | ServiceName

/** The one place that decides whether a service is offered or announced as coming soon. */
export function isAvailable(service: ServiceId): boolean {
  return service === 'assistance' || service === 'rental' ? isServiceOpen(service) : true
}
