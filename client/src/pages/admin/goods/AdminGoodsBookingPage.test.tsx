import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, expect, it, vi } from 'vitest'
import { AdminGoodsBookingPage } from '@/pages/admin/goods/AdminGoodsBookingPage'
import { ADMIN_BOOKING, ADMIN_COMPLAINT } from '@/test/adminGoodsData'
import { answerApi, renderRoutes } from '@/test/render'
import type { AdminGoodsBooking } from '@/types/adminGoods'
import type { GoodsStatus } from '@/types/goods'

const URL = '/admin/goods/bookings/GTABC234'

function open(changes: Partial<AdminGoodsBooking> = {}, answers: Parameters<typeof answerApi>[0] = {}) {
  const calls = answerApi({ [`GET ${URL}`]: { data: { ...ADMIN_BOOKING, ...changes } }, ...answers })
  renderRoutes([{ path: '/admin/goods/bookings/:bookingId', element: <AdminGoodsBookingPage /> }], URL)
  return calls
}

const user = userEvent.setup()
afterEach(() => vi.restoreAllMocks())

it.each<[GoodsStatus, string[]]>([
  ['requested', ['Cancel booking']],
  ['driver_arrived', ['Cancel booking']],
  ['goods_picked_up', ['Mark as delivered', 'Cancel booking']],
  ['in_transit', ['Mark as delivered', 'Cancel booking']],
  ['delivered', ['Complete booking']],
  ['completed', []],
  ['cancelled', []],
])('offers only what the API allows when %s', async (status, expected) => {
  open({ status })
  await screen.findByText('Two wooden beds')
  const actions = ['Mark as delivered', 'Complete booking', 'Cancel booking']
  expect(actions.filter((name) => screen.queryByRole('button', { name }))).toEqual(expected)
})

it.each([
  ['Mark as delivered', 'Mark delivered', 'deliver', 'in_transit'],
  ['Complete booking', 'Complete', 'complete', 'delivered'],
  ['Cancel booking', 'Cancel booking', 'cancel', 'in_transit'],
] as const)('%s sends the reason', async (label, confirm, action, status) => {
  const calls = open({ status }, { [`POST ${URL}/${action}`]: { data: ADMIN_BOOKING } })
  await user.click(await screen.findByRole('button', { name: label }))
  const sheet = within(screen.getByRole('dialog'))
  await user.type(sheet.getByLabelText('Reason'), 'Agreed by phone')
  await user.click(sheet.getByRole('button', { name: confirm }))
  await waitFor(() =>
    expect(calls.find(({ method }) => method === 'POST')).toMatchObject({
      url: `${URL}/${action}`,
      body: { reason: 'Agreed by phone' },
    }),
  )
})

it('keeps the sheet open with the message when someone else was faster', async () => {
  const message = 'This booking just changed. Refresh and try again.'
  open({}, { [`POST ${URL}/cancel`]: { status: 409, data: { message } } })
  await user.click(await screen.findByRole('button', { name: 'Cancel booking' }))
  const sheet = within(screen.getByRole('dialog'))
  await user.type(sheet.getByLabelText('Reason'), 'Agreed by phone')
  await user.click(sheet.getByRole('button', { name: 'Cancel booking' }))
  expect(await sheet.findByText(message)).toBeInTheDocument()
})

it('requests a private photo only when it is opened, because each look is recorded', async () => {
  const tab = { opener: window, location: { href: '' }, close: vi.fn() }
  vi.spyOn(window, 'open').mockReturnValue(tab as unknown as Window)
  const calls = open({}, { [`GET ${URL}/files/f1`]: { data: { url: 'https://files.example.com/f1' } } })
  const button = await screen.findByRole('button', { name: 'Goods photo 1' })
  expect(calls.some(({ url }) => url.includes('/files/'))).toBe(false)
  await user.click(button)
  await waitFor(() => expect(tab.location.href).toBe('https://files.example.com/f1'))
})

it('never presents an estimate as an agreed price', async () => {
  open({
    status: 'requested',
    price: { kind: 'estimated', distanceKm: 40, vehicleFare: 900, loadingCharge: 0, unloadingCharge: 0, total: 900 },
  })
  expect(await screen.findByText('Estimated price')).toBeInTheDocument()
  expect(screen.getByText(/not an agreed price/)).toBeInTheDocument()
  expect(screen.queryByText('Agreed price')).not.toBeInTheDocument()
})

it('shows quotes, complaints and drivers who gave the job up', async () => {
  open({
    pricingMode: 'quote',
    quotes: [
      {
        id: 'q1',
        vehicleId: 'v1',
        vehicleFare: 2500,
        loadingCharge: 0,
        unloadingCharge: 0,
        total: 2500,
        note: '',
        expiresAt: 1,
        status: 'expired',
        createdAt: 1,
        driver: { id: 'p2', name: 'Other Driver' },
      },
    ],
    complaints: [ADMIN_COMPLAINT],
    previousDrivers: [{ id: 'p3', name: 'First Driver', cancelledAt: 1, reason: 'Flat tyre' }],
  })
  expect(await screen.findByText('₹2,500, Other Driver')).toBeInTheDocument()
  expect(screen.getByText('Expired')).toBeInTheDocument()
  expect(screen.getByText(ADMIN_COMPLAINT.description)).toBeInTheDocument()
  expect(screen.getByText('Flat tyre')).toBeInTheDocument()
})
