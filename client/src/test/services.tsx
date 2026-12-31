import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, vi } from 'vitest'
import { answerWithSample } from '@/dev/samples'
import { RequireRole } from '@/routes/RequireRole'
import { adminServiceRoutes, customerServiceRoutes } from '@/routes/serviceRoutes'
import type { Endpoint } from '@/services/contract'
import { renderRoutes } from '@/test/render'

/** A sample that matches the contract, to start from. */
export const sampleOf = <Output, Payload>({ method, path }: Endpoint<Output, Payload>) =>
  answerWithSample(`${method} ${path}`) as Output

/** Both APIs answer. Call before each test. */
export function connectServices() {
  vi.stubEnv('VITE_ASSISTANCE_API', 'on')
  vi.stubEnv('VITE_RENTAL_API', 'on')
  vi.stubEnv('VITE_SERVICE_SAMPLES', '')
  vi.stubGlobal('scrollTo', () => Promise.resolve())
}

/** The real pages behind the real role checks. */
export const openApp = (path: string) =>
  renderRoutes(
    [
      { path: '/', children: [{ element: <RequireRole role="passenger" />, children: customerServiceRoutes }] },
      { path: '/admin', element: <RequireRole role="admin" />, children: adminServiceRoutes },
      { path: '/login', element: <p>Login page</p> },
    ],
    path,
  )

export const user = userEvent.setup()
export const dialog = () => within(screen.getByRole('dialog'))
export const press = async (name: string | RegExp) => user.click(await screen.findByRole('button', { name }, { timeout: 5000 }))
export const type = (label: string | RegExp, value: string, scope: Pick<typeof screen, 'getByLabelText'> = screen) =>
  fireEvent.change(scope.getByLabelText(label), { target: { value } })
/** Confirms in the open sheet and waits until it has closed. */
export async function confirm(name: string | RegExp) {
  await user.click(dialog().getByRole('button', { name }))
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
}

export function stubPosition(result: { lat: number; lng: number; accuracy: number } | 'denied') {
  Object.defineProperty(navigator, 'geolocation', {
    configurable: true,
    value: {
      getCurrentPosition: (done: PositionCallback, fail: PositionErrorCallback) =>
        result === 'denied'
          ? fail({ code: 1, PERMISSION_DENIED: 1 } as GeolocationPositionError)
          : done({ coords: { latitude: result.lat, longitude: result.lng, accuracy: result.accuracy } } as GeolocationPosition),
      watchPosition: () => 1,
      clearWatch: () => undefined,
    },
  })
}
