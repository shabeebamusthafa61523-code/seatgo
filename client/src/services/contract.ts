import { isConnected, usesSamples, type ServiceName } from '@/config/services'
import { ApiError } from '@/lib/apiError'
import { api } from '@/services/api'

type Method = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'
export type PathParams = Record<string, string>

/**
 * One operation the web app needs from an API. The requirements document is written from these,
 * so what the screens use and what is asked of the backend are the same.
 */
export interface Endpoint<Output, Payload = void> {
  service: ServiceName
  method: Method
  /** Below /api, with :names for parameters. */
  path: string
  purpose: string
  /** Only for types. The query of a GET, or the body of anything else. */
  types?: (payload: Payload) => Output
}

export const defineEndpoint =
  (service: ServiceName) =>
  <Output, Payload = void>(
    method: Method,
    path: string,
    purpose: string,
  ): Endpoint<Output, Payload> => ({ service, method, path, purpose })

export function buildPath(path: string, params: PathParams = {}): string {
  return path.replace(/:(\w+)/g, (_, name: string) => {
    const value = params[name]
    if (!value) throw new Error(`Missing "${name}" for ${path}`)
    return encodeURIComponent(value)
  })
}

/** Refuses before anything is sent while the API of the service does not exist. */
export async function callEndpoint<Output, Payload>(
  { service, method, path }: Endpoint<Output, Payload>,
  params?: PathParams,
  payload?: Payload,
): Promise<Output> {
  if (!isConnected(service)) {
    // Checked again here so that a build leaves the sample data out.
    if (import.meta.env.DEV && usesSamples(service)) {
      const { answerWithSample } = await import('@/dev/samples')
      return answerWithSample(`${method} ${path}`) as Output
    }
    throw new ApiError('This service is not open yet.', 501)
  }
  const { data } = await api.request<Output>({
    method,
    url: buildPath(path, params),
    ...(method === 'GET' ? { params: payload } : { data: payload }),
  })
  return data
}
