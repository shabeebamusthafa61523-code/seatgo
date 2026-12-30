import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { ReactNode } from 'react'
import { expect, it } from 'vitest'
import {
  AdminGoodsActivityPage,
  AdminGoodsBookingsPage,
  AdminGoodsCategoriesPage,
  AdminGoodsComplaintsPage,
  AdminGoodsPage,
  AdminGoodsProvidersPage,
  AdminGoodsVehiclesPage,
} from '@/pages/admin'
import { ADMIN_BOOKING, ADMIN_CATEGORIES, ADMIN_COMPLAINT, ADMIN_PROVIDER } from '@/test/adminGoodsData'
import { answerApi, renderRoutes } from '@/test/render'

const user = userEvent.setup()
const page = (items: unknown[], total = items.length) => ({ data: { items, total, page: 1, limit: 20 } })
const open = (element: ReactNode, query = '') => renderRoutes([{ path: '/', element }], `/${query}`)
const lastParams = (calls: ReturnType<typeof answerApi>) => calls.at(-1)?.params

it('shows the numbers of the API, each with its list', async () => {
  answerApi({
    'GET /admin/goods/stats': {
      data: {
        bookings: { total: 12, open: 3, current: 2, completed: 6, cancelled: 1 },
        providers: { pending: 4, verified: 9, suspended: 0 },
        vehiclesToReview: 5,
        openComplaints: 7,
      },
    },
  })
  open(<AdminGoodsPage />)
  const link = await screen.findByRole('link', { name: 'Providers to check' })
  expect(link).toHaveAttribute('href', '/admin/goods/providers')
  expect(within(link.closest('div')!).getByText('4')).toBeInTheDocument()
  expect(screen.getByRole('link', { name: 'Unfinished complaints' })).toBeInTheDocument()
})

it('starts with providers to check and filters by suspension', async () => {
  const calls = answerApi({ 'GET /admin/goods/providers': page([ADMIN_PROVIDER]) })
  open(<AdminGoodsProvidersPage />)
  expect(await screen.findByText('Test Driver')).toBeInTheDocument()
  expect(lastParams(calls)).toEqual({ page: 1, status: 'pending' })
  await user.selectOptions(screen.getByLabelText('Show'), 'suspended')
  await waitFor(() => expect(lastParams(calls)).toEqual({ page: 1, suspended: 'true' }))
})

it('opens a vehicle on its owner’s page', async () => {
  const [vehicle] = ADMIN_PROVIDER.vehicles
  answerApi({
    'GET /admin/goods/vehicles': page([{ ...vehicle, driver: { id: 'p1', name: 'Test Driver' } }]),
    'GET /admin/goods/categories': { data: ADMIN_CATEGORIES },
  })
  open(<AdminGoodsVehiclesPage />)
  expect(await screen.findByRole('link', { name: /KL 10 G 1000/ })).toHaveAttribute('href', '/admin/goods/providers/p1')
})

it('filters bookings by the address, and marks estimates', async () => {
  const { id, status, pricingMode, pickup, delivery, vehicleCategory } = ADMIN_BOOKING
  const row = {
    id,
    status,
    pricingMode,
    pickup,
    delivery,
    vehicleCategory,
    goodsType: 'furniture',
    customer: { id: 'c1', name: 'Test Customer' },
    pickupAt: 1,
    createdAt: 1,
    price: { kind: 'estimated', distanceKm: 1, vehicleFare: 900, loadingCharge: 0, unloadingCharge: 0, total: 900 },
  }
  const calls = answerApi({ 'GET /admin/goods/bookings': page([row], 45) })
  open(<AdminGoodsBookingsPage />, '?status=in_transit&mode=fixed')
  expect(await screen.findByText(/Manjeri to Nilambur.*About ₹900/)).toBeInTheDocument()
  expect(lastParams(calls)).toEqual({ page: 1, status: 'in_transit', mode: 'fixed' })
  await user.click(screen.getByRole('button', { name: 'Next' }))
  await waitFor(() => expect(lastParams(calls)).toMatchObject({ page: 2, status: 'in_transit' }))
  await user.type(screen.getByRole('searchbox'), 'GTABC234{Enter}')
  await waitFor(() => expect(lastParams(calls)).toMatchObject({ page: 1, search: 'GTABC234' }))
})

it('says when a list is empty, and lets a failed one be tried again', async () => {
  let isDown = true
  answerApi({
    'GET /admin/goods/complaints': () =>
      isDown ? { status: 503, data: { message: 'Not available right now' } } : page([]),
  })
  open(<AdminGoodsComplaintsPage />)
  expect(await screen.findByText('Not available right now')).toBeInTheDocument()
  isDown = false
  await user.click(screen.getByRole('button', { name: 'Try again' }))
  expect(await screen.findByText('No complaints are in this state.')).toBeInTheDocument()
})

it('starts and closes a complaint, and leaves closed ones alone', async () => {
  const calls = answerApi({
    'GET /admin/goods/complaints': page([
      ADMIN_COMPLAINT,
      { ...ADMIN_COMPLAINT, id: 'k2', status: 'resolved', resolution: 'Refunded in cash' },
    ]),
    'PATCH /admin/goods/complaints/k1': { data: ADMIN_COMPLAINT },
  })
  open(<AdminGoodsComplaintsPage />, '?status=all')
  expect(await screen.findByText('Refunded in cash')).toBeInTheDocument()
  expect(screen.getAllByRole('button', { name: 'Resolve' })).toHaveLength(1)

  const changes = () => calls.filter(({ method }) => method === 'PATCH').map(({ body }) => body)
  await user.click(screen.getByRole('button', { name: 'Start looking into it' }))
  await waitFor(() => expect(changes()).toEqual([{ status: 'in_review' }]))
  await user.click(screen.getByRole('button', { name: 'Resolve' }))
  const sheet = within(screen.getByRole('dialog'))
  await user.type(sheet.getByLabelText('Your answer'), 'The driver pays for the repair')
  await user.click(sheet.getByRole('button', { name: 'Resolve' }))
  await waitFor(() =>
    expect(changes()[1]).toEqual({ status: 'resolved', resolution: 'The driver pays for the repair' }),
  )
})

it('says which types have no price', async () => {
  answerApi({ 'GET /admin/goods/categories': { data: ADMIN_CATEGORIES } })
  open(<AdminGoodsCategoriesPage />)
  expect(await screen.findByText(/₹500 for the first 5 km, then ₹22.5 per km/)).toBeInTheDocument()
  expect(screen.getByText('Quotes only')).toBeInTheDocument()
})

it('links activity to its subject and survives actions it does not know', async () => {
  const entry = { adminName: 'Admin', createdAt: 1, targetId: 't1' }
  answerApi({
    'GET /admin/goods/audit': page([
      { ...entry, id: 'a1', action: 'goods_vehicle.approved', summary: 'Test Driver, KL 10 G 1000' },
      { ...entry, id: 'a2', action: 'goods_file.accessed', summary: 'GTABC234' },
      { ...entry, id: 'a3', action: 'goods_new.thing', summary: 'Something' },
      {
        ...entry,
        id: 'a4',
        action: 'goods_category.updated',
        summary: 'Mini Truck',
        reason: 'pricing: null to {"baseFare":500,"perKm":20}; loadingCharge: null to 150',
      },
    ]),
  })
  open(<AdminGoodsActivityPage />)
  expect(await screen.findByRole('link', { name: /Approved a vehicle/ })).toHaveAttribute('href', '/admin/goods/providers/t1')
  expect(screen.getByRole('link', { name: /Viewed a photo/ })).toHaveAttribute('href', '/admin/goods/bookings/GTABC234')
  expect(screen.getByRole('link', { name: /Other change.*Something/ })).toBeInTheDocument()
  expect(
    screen.getByText(/Mini Truck.*pricing: null to baseFare: 500, perKm: 20; loadingCharge: null to 150/),
  ).toBeInTheDocument()
})
