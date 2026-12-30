import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, it } from 'vitest'
import { GoodsBookingPage } from '@/pages/goods/GoodsBookingPage'
import { GoodsBookingsPage } from '@/pages/goods/GoodsBookingsPage'
import { ADMIN_BOOKING, ADMIN_COMPLAINT } from '@/test/adminGoodsData'
import { answerApi, renderRoutes } from '@/test/render'
import type { CustomerQuote, GoodsBooking, GoodsStatus } from '@/types/goods'

const URL = '/goods/bookings/GTABC234'
const WITHOUT_DRIVER: GoodsBooking = { ...ADMIN_BOOKING, driver: undefined, vehicle: undefined }
const OPEN: GoodsBooking = { ...WITHOUT_DRIVER, status: 'quotation_received', pricingMode: 'quote', price: { kind: 'quotation_required' } }

const QUOTE: CustomerQuote = {
  id: 'a1b2c3',
  vehicleId: 'v1',
  vehicleFare: 1400,
  loadingCharge: 100,
  unloadingCharge: 0,
  total: 1500,
  note: 'Can come today',
  expiresAt: 1,
  status: 'active',
  createdAt: 1,
  driver: { name: 'Test Driver', jobsCompleted: 0 },
  vehicle: { model: 'Tata Ace Gold', maxLoadKg: 750, photos: [] },
}

function open(first: GoodsBooking, answers: Parameters<typeof answerApi>[0] = {}) {
  const state = { booking: first }
  const calls = answerApi({
    [`GET ${URL}`]: () => ({ data: state.booking }),
    [`GET ${URL}/complaints`]: { data: [] },
    [`GET ${URL}/quotes`]: { data: [QUOTE] },
    ...answers,
  })
  renderRoutes([{ path: '/goods/bookings/:bookingId', element: <GoodsBookingPage /> }], URL)
  return { state, sent: () => calls.filter(({ method }) => method === 'POST') }
}
const user = userEvent.setup()
const dialog = () => within(screen.getByRole('dialog'))

it('compares quotes and confirms the price before choosing one', async () => {
  const { state, sent } = open(OPEN, {
    [`POST ${URL}/quotes/a1b2c3/select`]: () => {
      state.booking = { ...ADMIN_BOOKING, status: 'confirmed' }
      return { data: state.booking }
    },
  })
  expect(await screen.findByText('Vehicle ₹1,400, loading ₹100')).toBeInTheDocument()
  expect(screen.getByText('New to goods transport')).toBeInTheDocument()
  await user.click(screen.getByRole('button', { name: 'Choose Test Driver' }))
  expect(dialog().getByText(/agreed price will be ₹1,500/)).toBeInTheDocument()
  expect(sent()).toHaveLength(0)
  await user.click(dialog().getByRole('button', { name: 'Choose quote' }))
  expect(await screen.findByText('You have a driver')).toBeInTheDocument()
  expect(screen.queryByText('Quotes')).not.toBeInTheDocument()
})

it('explains a quote that was just withdrawn', async () => {
  const message = 'This quote is no longer available.'
  open(OPEN, { [`POST ${URL}/quotes/a1b2c3/select`]: { status: 409, data: { message } } })
  await user.click(await screen.findByRole('button', { name: 'Choose Test Driver' }))
  await user.click(dialog().getByRole('button', { name: 'Choose quote' }))
  expect(await dialog().findByText(message)).toBeInTheDocument()
})

it.each<[GoodsStatus, string, boolean]>([
  ['requested', 'Waiting for a driver', true],
  ['quotation_pending', 'Waiting for quotes', true],
  ['driver_assigned', 'You have a driver', true],
  ['driver_arrived', 'Your driver is at the pickup', true],
  ['goods_picked_up', 'Your goods are picked up', false],
  ['in_transit', 'Your goods are on the way', false],
  ['delivered', 'Your goods are delivered', false],
  ['completed', 'Completed', false],
  ['cancelled', 'Booking cancelled', false],
])('%s says so, and allows cancelling only before pickup', async (status, title, canCancel) => {
  open({ ...ADMIN_BOOKING, status })
  expect(await screen.findByRole('heading', { name: title })).toBeInTheDocument()
  expect(Boolean(screen.queryByRole('button', { name: 'Cancel booking' }))).toBe(canCancel)
  expect(Boolean(screen.queryByRole('button', { name: 'Confirm delivery' }))).toBe(status === 'delivered')
})

it('shows the delivery code and the driver’s number during the trip', async () => {
  open({ ...ADMIN_BOOKING, deliveryCode: '123456' })
  expect(await screen.findByText('123456')).toBeInTheDocument()
  expect(screen.getByRole('link', { name: /Call/ })).toHaveAttribute('href', 'tel:+919000000001')
})

it('cancels with or without a reason', async () => {
  const { sent } = open({ ...OPEN, status: 'quotation_pending' }, {
    [`POST ${URL}/cancel`]: { data: { ...OPEN, status: 'cancelled', cancelledBy: 'customer' } },
  })
  await user.click(await screen.findByRole('button', { name: 'Cancel booking' }))
  await user.click(dialog().getByRole('button', { name: 'Cancel booking' }))
  await waitFor(() => expect(sent()).toHaveLength(1))
  expect(sent()[0]?.body).toEqual({})
})

it('confirms delivery only after asking', async () => {
  const { state, sent } = open({ ...ADMIN_BOOKING, status: 'delivered' }, {
    [`POST ${URL}/confirm-receipt`]: () => {
      state.booking = { ...ADMIN_BOOKING, status: 'completed' }
      return { data: state.booking }
    },
  })
  await user.click(await screen.findByRole('button', { name: 'Confirm delivery' }))
  expect(sent()).toHaveLength(0)
  await user.click(dialog().getByRole('button', { name: 'Yes, confirm' }))
  expect(await screen.findByRole('heading', { name: 'Completed' })).toBeInTheDocument()
})

it('says when nobody answered, and when a driver gave up', async () => {
  open({
    ...OPEN,
    status: 'quotation_pending',
    previousDrivers: [{ id: 'p3', name: 'First Driver', cancelledAt: 1 }],
  })
  expect(await screen.findByText(/First Driver had to give up this job/)).toBeInTheDocument()
})

it('hides quotes of an expired booking', async () => {
  open({ ...OPEN, isExpired: true })
  expect(await screen.findByText('No driver was found in time')).toBeInTheDocument()
  expect(screen.queryByText('Quotes')).not.toBeInTheDocument()
  expect(screen.getByRole('link', { name: 'Book another goods vehicle' })).toBeInTheDocument()
})

it('sends one complaint at a time and shows SeatGo’s answer', async () => {
  const { id, category, description, createdAt } = ADMIN_COMPLAINT
  const answered = { id: 'k0', category, description, createdAt, status: 'resolved', resolution: 'The driver paid' }
  let complaints: unknown[] = [answered]
  const { sent } = open(ADMIN_BOOKING, {
    [`GET ${URL}/complaints`]: () => ({ data: complaints }),
    [`POST ${URL}/complaints`]: () => {
      complaints = [{ id, category, description, createdAt, status: 'open' }, answered]
      return { status: 201, data: complaints[0] }
    },
  })
  expect(await screen.findByText('The driver paid')).toBeInTheDocument()
  await user.click(screen.getByRole('button', { name: 'Report a problem' }))
  await user.selectOptions(dialog().getByLabelText('What is it about?'), 'delivery')
  await user.type(dialog().getByLabelText('What happened?'), 'One box is missing')
  await user.click(dialog().getByRole('button', { name: 'Send to SeatGo' }))
  expect(await screen.findByText('SeatGo’s answer will appear here.')).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: 'Report a problem' })).not.toBeInTheDocument()
  expect(sent()[0]?.body).toEqual({ category: 'delivery', description: 'One box is missing' })
})

it('says when the booking does not exist', async () => {
  open(ADMIN_BOOKING, {
    [`GET ${URL}`]: { status: 404, data: { message: 'We could not find this booking.' } },
  })
  expect(await screen.findByText('We could not find this booking.')).toBeInTheDocument()
})

it('lists bookings, filters them and has an empty state', async () => {
  const calls = answerApi({
    'GET /goods/bookings': () => ({
      data: calls.at(-1)?.params && (calls.at(-1)!.params as { status?: string }).status
        ? { items: [], total: 0, page: 1, limit: 20 }
        : { items: [OPEN], total: 1, page: 1, limit: 20 },
    }),
  })
  renderRoutes([{ path: '/goods', element: <GoodsBookingsPage /> }], '/goods')
  expect(await screen.findByRole('link', { name: /Manjeri to Nilambur/ })).toHaveAttribute('href', URL)
  expect(screen.getByText('Price by quote')).toBeInTheDocument()
  await user.selectOptions(screen.getByLabelText('Your bookings'), 'completed')
  expect(await screen.findByText('None of your bookings has this status.')).toBeInTheDocument()
  expect(calls.at(-1)?.params).toEqual({ page: 1, status: 'completed' })
})
