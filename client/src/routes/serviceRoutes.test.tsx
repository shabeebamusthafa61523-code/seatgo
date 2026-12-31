import { screen, waitFor } from '@testing-library/react'
import type { RouteObject } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { RequireRole } from '@/routes/RequireRole'
import { adminServiceRoutes, customerServiceRoutes } from '@/routes/serviceRoutes'
import { answerApi, renderRoutes } from '@/test/render'
import { refuseRefresh, signInAs, signOut } from '@/test/signIn'

const ROUTES: RouteObject[] = [
  { path: '/', children: customerServiceRoutes },
  { path: '/admin', children: adminServiceRoutes },
]
const IDS: Record<string, string> = {
  code: 'SASAMPLE1', vehicleId: 'rental-1', providerId: 'provider-1', operatorId: 'operator-1', renterId: 'user-1',
}
const fill = (path: string) =>
  path
    .replace('assistance/provider/vehicles/:vehicleId', 'assistance/provider/vehicles/truck-1')
    .replace(/:(\w+)/g, (_, name: string) => IDS[name] ?? name)
const getPaths = (base: string, routes: RouteObject[]) =>
  routes.flatMap((area) => (area.children ?? []).map((page) => fill([base, area.path, page.path].filter(Boolean).join('/'))))
const PATHS = [...getPaths('', customerServiceRoutes), ...getPaths('/admin', adminServiceRoutes)].map((path) =>
  path.startsWith('/') ? path : `/${path}`,
)

let calls: ReturnType<typeof answerApi>
beforeEach(() => {
  calls = answerApi({})
  vi.stubGlobal('scrollTo', () => Promise.resolve())
  vi.stubEnv('VITE_ASSISTANCE_API', '')
  vi.stubEnv('VITE_RENTAL_API', '')
  vi.stubEnv('VITE_SERVICE_SAMPLES', '')
})

describe('with sample data', () => {
  it.each(PATHS)('shows %s', async (path) => {
    vi.stubEnv('VITE_SERVICE_SAMPLES', 'on')
    renderRoutes(ROUTES, path)
    expect(await screen.findByRole('heading', { level: 1 }, { timeout: 8000 })).toBeInTheDocument()
    expect(screen.getByText(/Sample data. Nothing here is real/)).toBeInTheDocument()
    await waitFor(() => expect(screen.queryByText('Loading…')).not.toBeInTheDocument())
    expect(screen.queryByText('This didn’t load')).not.toBeInTheDocument()
    expect(screen.queryByText(/not found/i)).not.toBeInTheDocument()
    expect(calls).toHaveLength(0)
  }, 15_000)
})

describe('while the APIs do not exist', () => {
  it.each(['/assistance', '/assistance/provider/jobs', '/rental/search', '/admin/assistance/board', '/admin/rentals'])(
    'says that %s is not open and asks for nothing',
    async (path) => {
      renderRoutes(ROUTES, path)
      expect(await screen.findByText(/is not open yet/)).toBeInTheDocument()
      expect(calls).toHaveLength(0)
    },
  )

  it('still offers the emergency number', async () => {
    renderRoutes(ROUTES, '/assistance')
    expect(await screen.findByRole('link', { name: 'Call 112' })).toHaveAttribute('href', 'tel:112')
  })
})

describe('roles', () => {
  const guarded: RouteObject[] = [
    { path: '/', children: [{ element: <RequireRole role="passenger" />, children: customerServiceRoutes }] },
    { path: '/admin', element: <RequireRole role="admin" />, children: adminServiceRoutes },
    { path: '/login', element: <p>Login page</p> },
  ]

  it('sends guests to the login page and remembers where they were going', async () => {
    signOut()
    const router = renderRoutes(guarded, '/rental/bookings?status=past')
    expect(await screen.findByText('Login page')).toBeInTheDocument()
    expect(router.state.location.state).toEqual({ from: '/rental/bookings?status=past' })
  })

  it.each(['/admin/rentals', '/admin/assistance/board'])('keeps customers out of %s', async (path) => {
    await signInAs('passenger')
    renderRoutes(guarded, path)
    expect(await screen.findByText('Only SeatGo admins can open this page.')).toBeInTheDocument()
  })

  it('lets customers and admins into their own pages', async () => {
    vi.stubEnv('VITE_SERVICE_SAMPLES', 'on')
    await signInAs('passenger')
    const router = renderRoutes(guarded, '/rental')
    expect(await screen.findByRole('heading', { name: 'Vehicle rental' })).toBeInTheDocument()
    await signInAs('admin')
    await router.navigate('/admin/rentals')
    expect(await screen.findByText('Operators to check')).toBeInTheDocument()
  })

  it('returns to the login page when the session has ended', async () => {
    vi.stubEnv('VITE_RENTAL_API', 'on')
    await signInAs('passenger')
    refuseRefresh()
    answerApi({ 'GET /rentals/bookings': { status: 401, data: { message: 'Sign in to continue' } } })
    renderRoutes(guarded, '/rental/bookings')
    expect(await screen.findByText('Login page')).toBeInTheDocument()
  })
})

it('warns when the device is offline', async () => {
  vi.stubEnv('VITE_SERVICE_SAMPLES', 'on')
  vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false)
  renderRoutes(ROUTES, '/rental')
  expect(await screen.findByText(/You are offline/)).toBeInTheDocument()
})
