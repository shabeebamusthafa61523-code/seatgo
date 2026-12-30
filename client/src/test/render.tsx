import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render } from '@testing-library/react'
import { AxiosError, type InternalAxiosRequestConfig } from 'axios'
import { createMemoryRouter, RouterProvider, type RouteObject } from 'react-router-dom'
import { api } from '@/services/api'

interface Call {
  method: string
  url: string
  body: unknown
  params?: unknown
}
type Answer = { status?: number; data?: unknown } | ((body: unknown) => { status?: number; data?: unknown })

/**
 * Answers API calls in tests, by "METHOD /path". Everything above the network runs for real,
 * including error handling. Returns the calls that were made.
 */
export function answerApi(answers: Record<string, Answer>): Call[] {
  const calls: Call[] = []
  api.defaults.adapter = (config: InternalAxiosRequestConfig) => {
    const method = (config.method ?? 'get').toUpperCase()
    const url = config.url ?? ''
    const body: unknown = typeof config.data === 'string' ? JSON.parse(config.data) : undefined
    calls.push({ method, url, body, params: config.params as unknown })
    const answer = answers[`${method} ${url}`]
    const { status = 200, data } = (typeof answer === 'function' ? answer(body) : answer) ?? {
      status: 500,
      data: { message: `No answer for ${method} ${url}` },
    }
    const response = { data, status, statusText: '', headers: {}, config }
    return status < 400
      ? Promise.resolve(response)
      : Promise.reject(new AxiosError('Refused', undefined, config, null, response))
  }
  return calls
}

export function renderRoutes(routes: RouteObject[], path: string) {
  const router = createMemoryRouter(routes, { initialEntries: [path] })
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  render(
    <QueryClientProvider client={client}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  )
  return router
}
