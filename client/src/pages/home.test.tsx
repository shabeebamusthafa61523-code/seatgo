import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { RouterProvider } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { getServicePath, SERVICES } from '@/data/services'
import type { PlatformStatus } from '@/hooks/usePlatformStatus'
import { router } from '@/routes/router'
import { useAuthStore } from '@/stores/auth.store'
import { answerApi } from '@/test/render'
import { signInAs } from '@/test/signIn'

vi.setConfig({ testTimeout: 20_000 })

const user = userEvent.setup()
const signOut = () => useAuthStore.setState({ status: 'guest', user: null })

/** What the administrator has set. Everything is on unless a test says otherwise. */
const platform = (services: Partial<PlatformStatus['services']> = {}, maintenance = false) => ({
  'GET /platform/status': {
    data: {
      services: { rides: true, goods: true, rental: true, assistance: true, ...services },
      maintenance: { enabled: maintenance, message: '' },
      support: { phone: '', email: '', whatsapp: '', emergencyPhone: '' },
    } satisfies PlatformStatus,
  },
})

/** The real app, with every route. */
async function open(path: string) {
  await router.navigate(path)
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  render(
    <QueryClientProvider client={client}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  )
}
const at = (path: string) =>
  waitFor(() => expect(router.state.location.pathname + router.state.location.hash).toBe(path))
const card = (name: string) => within(screen.getByRole('article', { name }))
const row = () => within(screen.getByRole('navigation', { name: 'SeatGo services', hidden: true }))

beforeEach(() => {
  vi.stubGlobal('scrollTo', () => Promise.resolve())
  Element.prototype.scrollIntoView = () => undefined
  vi.stubEnv('VITE_ASSISTANCE_API', '')
  vi.stubEnv('VITE_RENTAL_API', '')
  vi.stubEnv('VITE_SERVICE_SAMPLES', '')
  answerApi({ ...platform(), 'GET /rides/nearby': { data: [] } })
  signOut()
})

describe('homepage', () => {
  it('presents four services, not only rides', async () => {
    await open('/')
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('More Than Just Rides.')
    expect(screen.getByRole('heading', { name: 'One Platform for Every Transportation Need.' })).toBeInTheDocument()
    expect(screen.getAllByRole('article').map((item) => within(item).getByRole('heading').textContent)).toEqual([
      'Passenger Rides', 'Goods Transport', 'Vehicle Assistance', 'Vehicle Rental',
    ])
    for (const { name, description } of SERVICES) expect(card(name).getByText(description)).toBeInTheDocument()
    for (const name of ['Why choose SeatGo?', 'How SeatGo works', /Know who you travel with/, /need to move today/]) {
      expect(screen.getByRole('heading', { name })).toBeInTheDocument()
    }
    expect(screen.getByRole('contentinfo')).toHaveTextContent('Contact')
  })

  it('announces services without an API and offers no action for them', async () => {
    await open('/')
    for (const name of ['Vehicle Assistance', 'Vehicle Rental']) {
      expect(card(name).getByText('Coming soon')).toBeInTheDocument()
      expect(card(name).queryByRole('link')).not.toBeInTheDocument()
      expect(card(name).queryByRole('button')).not.toBeInTheDocument()
    }
    expect(card('Vehicle Rental').getByText(/chauffeur-driven/)).toBeInTheDocument()
    expect(card('Vehicle Assistance').getByText(/call 112/)).toBeInTheDocument()
    expect(document.body).not.toHaveTextContent(/self-drive/i)
    // Nothing on the page leads to a page that cannot do anything.
    const targets = screen.getAllByRole('link', { hidden: true }).map((link) => link.getAttribute('href'))
    expect(targets.filter((to) => /^\/(assistance|rental)/.test(to ?? ''))).toEqual([])
  })

  it.each([
    ['VITE_ASSISTANCE_API', 'Vehicle Assistance', 'Get Assistance', '/assistance', 'Vehicle Rental'],
    ['VITE_RENTAL_API', 'Vehicle Rental', 'Explore Rentals', '/rental', 'Vehicle Assistance'],
  ])('%s opens %s everywhere, and only that', async (flag, name, cta, path, other) => {
    vi.stubEnv(flag, 'on')
    await open('/')
    expect(await card(name).findByRole('link', { name: cta })).toHaveAttribute('href', path)
    expect(card(name).queryByText('Coming soon')).not.toBeInTheDocument()
    expect(row().getByRole('link', { name, hidden: true })).toHaveAttribute('href', path)
    expect(within(screen.getByRole('contentinfo')).getByRole('link', { name })).toHaveAttribute('href', path)
    expect(card(other).getByText('Coming soon')).toBeInTheDocument()
  })

  it('keeps sample data out of what counts as a real opening', async () => {
    vi.stubEnv('VITE_SERVICE_SAMPLES', 'on')
    await open('/')
    // Development only: the pages work and carry a banner. A build ignores the setting.
    expect(await card('Vehicle Rental').findByRole('link', { name: 'Explore Rentals' })).toBeInTheDocument()
  })

  it.each([
    ['Explore Services', 0, '/#services'],
    ['Book a Ride', 0, '/passenger-rides'],
    ['Book a Ride', 1, '/passenger-rides'],
    ['Book a Ride', 2, '/passenger-rides'],
  ])('button "%s" (%i) leads to %s', async (name, index, path) => {
    await open('/')
    await card('Passenger Rides').findByText('Available')
    await user.click(within(screen.getByRole('main')).getAllByRole('link', { name })[index]!)
    await at(path)
  })

  it.each([0, 1])('goods button %i asks a guest to sign in and remembers the way', async (index) => {
    await open('/')
    await card('Passenger Rides').findByText('Available')
    await user.click(within(screen.getByRole('main')).getAllByRole('link', { name: 'Transport Goods' })[index]!)
    await at('/login')
    expect(router.state.location.state).toEqual({ from: '/goods/new' })
  })

  it('takes a signed-in customer straight to the goods form', async () => {
    await signInAs('passenger')
    answerApi({ ...platform(), 'GET /goods/categories': { data: [] } })
    await open('/')
    await user.click(await card('Goods Transport').findByRole('link', { name: 'Transport Goods' }))
    await at('/goods/new')
  })

  it('sends everyone with an open assistance service to its real page', async () => {
    vi.stubEnv('VITE_ASSISTANCE_API', 'on')
    await signInAs('passenger')
    await open('/')
    await user.click(await card('Vehicle Assistance').findByRole('link', { name: 'Get Assistance' }))
    expect(await screen.findByRole('heading', { level: 1, name: 'Vehicle assistance' }, { timeout: 8000 })).toBeInTheDocument()
  })

  it('takes away the action of a service that an administrator paused', async () => {
    vi.stubEnv('VITE_RENTAL_API', 'on')
    answerApi(platform({ rental: false, goods: false }))
    await open('/')
    for (const name of ['Vehicle Rental', 'Goods Transport']) {
      expect(await card(name).findByText('Temporarily unavailable')).toBeInTheDocument()
      expect(card(name).queryByRole('link')).not.toBeInTheDocument()
    }
    expect(within(screen.getByRole('main')).queryByRole('link', { name: 'Transport Goods' })).not.toBeInTheDocument()
    expect(card('Passenger Rides').getByRole('link', { name: 'Book a Ride' })).toBeInTheDocument()
    // Not built comes before paused: it was never open.
    expect(card('Vehicle Assistance').getByText('Coming soon')).toBeInTheDocument()
    expect(screen.getByRole('contentinfo')).toHaveTextContent('Vehicle RentalUnavailable')
  })

  it.each([
    ['rides are paused', platform({ rides: false })],
    ['the platform is under maintenance', platform({}, true)],
  ])('offers no ride on the page while %s', async (_, answers) => {
    answerApi(answers)
    await open('/')
    expect(await card('Passenger Rides').findByText('Temporarily unavailable')).toBeInTheDocument()
    expect(within(screen.getByRole('main')).queryByRole('link', { name: 'Book a Ride' })).not.toBeInTheDocument()
  })

  it('does not call a service available before the platform has said so', async () => {
    answerApi({})
    await open('/')
    expect(card('Passenger Rides').getByText('Checking availability…')).toBeInTheDocument()
    expect(card('Passenger Rides').queryByRole('link')).not.toBeInTheDocument()
    // Without an answer the button still leads on, because the server has the last word.
    expect(await card('Passenger Rides').findByRole('link', { name: 'Book a Ride' })).toBeInTheDocument()
    expect(screen.queryByText('Available')).not.toBeInTheDocument()
  })

  it('shows contact details only when they are set', async () => {
    await open('/')
    const footer = within(screen.getByRole('contentinfo'))
    expect(footer.getByText('Kerala, India')).toBeInTheDocument()
    expect(footer.queryByRole('link', { name: /@/ })).not.toBeInTheDocument()
  })
})

describe('navigation', () => {
  it('lists the services in the wide menu', async () => {
    await open('/')
    const links = row().getAllByRole('link', { hidden: true })
    expect(links.map((link) => [link.textContent, link.getAttribute('href')])).toEqual([
      ['Home', '/'],
      ['Passenger Rides', '/passenger-rides'],
      ['Goods Transport', '/goods'],
      ['Vehicle AssistanceSoon', '/#vehicle-assistance'],
      ['Vehicle RentalSoon', '/#vehicle-rental'],
      ['About', '/about'],
    ])
    expect(links.filter((link) => link.getAttribute('aria-current')).map((link) => link.textContent)).toEqual(['Home'])
  })

  it('opens, navigates and closes the menu on phones', async () => {
    await open('/')
    await user.click(screen.getByRole('button', { name: 'Menu' }))
    const menu = within(screen.getByRole('dialog', { name: 'Menu' }))
    expect(menu.getByRole('link', { name: 'Log in' })).toHaveAttribute('href', '/login')
    expect(menu.getByRole('link', { name: 'Register' })).toHaveAttribute('href', '/register')
    await user.click(menu.getByRole('link', { name: /Vehicle Rental/ }))
    await at('/#vehicle-rental')
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Menu' }))
    await user.click(within(screen.getByRole('dialog')).getByRole('link', { name: 'About' }))
    expect(await screen.findByRole('heading', { level: 1, name: 'About SeatGo' })).toBeInTheDocument()
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('keeps profile, rides, notifications and dashboards for signed-in people', async () => {
    await signInAs('passenger', 'driver')
    await open('/')
    const header = within(screen.getByRole('banner'))
    for (const [name, to] of [['My Rides', '/my-rides'], ['Notifications', '/notifications'], ['Profile', '/profile']] as const) {
      expect(header.getByRole('link', { name })).toHaveAttribute('href', to)
    }
    await user.click(screen.getByRole('button', { name: 'Menu' }))
    const menu = within(screen.getByRole('dialog'))
    expect(menu.getByRole('link', { name: 'Driver dashboard' })).toHaveAttribute('href', '/driver')
    expect(menu.queryByRole('link', { name: 'Admin dashboard' })).not.toBeInTheDocument()
    expect(menu.queryByRole('link', { name: 'Log in' })).not.toBeInTheDocument()
  })

  it('has a card on the homepage for every "coming soon" link', async () => {
    await open('/')
    for (const service of SERVICES.slice(2)) {
      expect(document.getElementById(getServicePath(service).slice(2))).toHaveTextContent(service.name)
    }
  })
})

it('still searches for a shared ride', async () => {
  await open('/passenger-rides')
  expect(screen.getByRole('heading', { level: 1, name: 'Every seat has a destination.' })).toBeInTheDocument()
  expect(await screen.findByText('No taxis nearby')).toBeInTheDocument()
  expect(screen.getByRole('link', { name: 'See all' })).toHaveAttribute('href', '/explore')
  await user.click(screen.getByRole('button', { name: /^From[CP]/ }))
  await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: /Perinthalmanna/ }))
  await user.click(screen.getByRole('button', { name: /^To[WC]/ }))
  await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: /Kozhikode/ }))
  await user.click(screen.getByRole('button', { name: 'Find Shared Rides' }))
  await at('/rides')
  expect(router.state.location.search).toMatch(/from=perinthalmanna&to=kozhikode/)
})
