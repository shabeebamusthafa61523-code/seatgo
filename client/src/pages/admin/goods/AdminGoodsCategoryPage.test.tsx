import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, it } from 'vitest'
import { toCategoryKey } from '@/lib/goodsCategory'
import { AdminGoodsCategoryPage } from '@/pages/admin/goods/AdminGoodsCategoryPage'
import { ADMIN_CATEGORIES } from '@/test/adminGoodsData'
import { answerApi, renderRoutes } from '@/test/render'

const URL = '/admin/goods/categories'

function open(path: string, answers: Parameters<typeof answerApi>[0] = {}) {
  const calls = answerApi({ [`GET ${URL}`]: { data: ADMIN_CATEGORIES }, ...answers })
  const router = renderRoutes(
    [
      { path: URL, element: <p>All types</p> },
      { path: `${URL}/new`, element: <AdminGoodsCategoryPage /> },
      { path: `${URL}/:categoryKey`, element: <AdminGoodsCategoryPage /> },
    ],
    `${URL}/${path}`,
  )
  return { router, change: () => calls.find(({ method }) => method !== 'GET') }
}
const user = userEvent.setup()
const type = async (label: string, text: string) => {
  await user.clear(screen.getByLabelText(label))
  await user.type(screen.getByLabelText(label), text)
}

it('makes permanent IDs the API accepts', () => {
  expect(toCategoryKey('407 / Light Commercial Vehicle')).toBe('407-light-commercial-vehicle')
  expect(toCategoryKey(' Mini  Truck! ')).toBe('mini-truck')
  expect(toCategoryKey('ലോറി')).toBe('')
  expect(toCategoryKey(`${'a'.repeat(39)} truck`)).toBe('a'.repeat(39))
})

it('adds a type without inventing a price', async () => {
  const { router, change } = open('new', { [`POST ${URL}`]: { status: 201, data: ADMIN_CATEGORIES[1] } })
  await screen.findByLabelText('Name')
  expect(screen.queryByLabelText('Base fare in ₹')).not.toBeInTheDocument()
  await type('Name', 'Bike Cargo')
  await user.click(screen.getByRole('button', { name: 'Add vehicle type' }))
  await waitFor(() => expect(router.state.location.pathname).toBe(URL))
  expect(change()?.body).toEqual({
    key: 'bike-cargo',
    name: 'Bike Cargo',
    description: '',
    isActive: true,
    sortOrder: 0,
    maxLoadKg: null,
    pricing: null,
    loadingCharge: null,
    unloadingCharge: null,
  })
})

it('starts with empty prices when a price is switched on', async () => {
  open('large-truck')
  await user.click(await screen.findByRole('switch', { name: /Set a price/ }))
  for (const label of ['Base fare in ₹', 'Kilometres in the base fare', '₹ for each further km', 'Minimum fare in ₹']) {
    expect(screen.getByLabelText(label)).toHaveValue(null)
    expect(screen.getByLabelText(label)).toBeRequired()
  }
})

it('sends only what changed', async () => {
  const { change } = open('mini-truck', { [`PATCH ${URL}/mini-truck`]: { data: ADMIN_CATEGORIES[0] } })
  await screen.findByLabelText('₹ for each further km')
  await type('₹ for each further km', '24.5')
  await user.clear(screen.getByLabelText('Loading in ₹ (optional)'))
  await user.click(screen.getByRole('button', { name: 'Save changes' }))
  await waitFor(() =>
    expect(change()?.body).toEqual({
      pricing: { baseFare: 500, includedKm: 5, perKm: 24.5, minimumFare: 600 },
      loadingCharge: null,
    }),
  )
})

it('sends nothing when nothing changed', async () => {
  const { change, router } = open('mini-truck')
  await user.click(await screen.findByRole('button', { name: 'Save changes' }))
  expect(change()).toBeUndefined()
  expect(router.state.location.pathname).toBe(`${URL}/mini-truck`)
})

it('removes a price when it is switched off', async () => {
  const { change } = open('mini-truck', { [`PATCH ${URL}/mini-truck`]: { data: ADMIN_CATEGORIES[0] } })
  await user.click(await screen.findByRole('switch', { name: /Set a price/ }))
  await user.click(screen.getByRole('button', { name: 'Save changes' }))
  await waitFor(() => expect(change()?.body).toEqual({ pricing: null }))
})

it('shows what the API refuses', async () => {
  open('mini-truck', {
    [`PATCH ${URL}/mini-truck`]: {
      status: 400,
      data: { message: 'Validation failed', errors: [{ path: 'pricing.baseFare', message: 'Too high' }] },
    },
  })
  await screen.findByLabelText('Base fare in ₹')
  await type('Base fare in ₹', '9000')
  await user.click(screen.getByRole('button', { name: 'Save changes' }))
  expect(await screen.findByText('Too high')).toBeInTheDocument()
  expect(screen.getByLabelText('Base fare in ₹')).toBeInvalid()
})

it('says when the type does not exist', async () => {
  open('no-such-type')
  expect(await screen.findByText('Vehicle type not found')).toBeInTheDocument()
})
