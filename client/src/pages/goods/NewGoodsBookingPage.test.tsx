import { fireEvent, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { NewGoodsBookingPage } from '@/pages/goods/NewGoodsBookingPage'
import { ADMIN_BOOKING } from '@/test/adminGoodsData'
import { CATEGORIES } from '@/test/goodsData'
import { answerApi, renderRoutes } from '@/test/render'

const ESTIMATED = {
  status: 'estimated',
  driversAvailable: true,
  estimate: { distanceKm: 66, vehicleFare: 1620, loadingCharge: 150, unloadingCharge: 0, total: 1770 },
}
const NEEDS_QUOTE = {
  status: 'quotation_required',
  driversAvailable: false,
  reason: 'There is no set price for this vehicle yet.',
}

function open(answers: Parameters<typeof answerApi>[0] = {}) {
  const calls = answerApi({
    'GET /goods/categories': { data: CATEGORIES },
    'POST /goods/estimate': { data: ESTIMATED },
    'POST /goods/bookings': { status: 201, data: { ...ADMIN_BOOKING, id: 'GTNEW234' } },
    ...answers,
  })
  const router = renderRoutes(
    [
      { path: '/goods', element: <p>All bookings</p> },
      { path: '/goods/new', element: <NewGoodsBookingPage /> },
      { path: '/goods/bookings/:id', element: <p>The booking</p> },
    ],
    '/goods/new',
  )
  const sent = (url: string) => calls.filter((call) => call.method === 'POST' && call.url === url)
  return { router, sent }
}

const user = userEvent.setup()
/** Set at once: typing every letter makes slow tests. */
const fill = (label: string, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } })

async function fillForm() {
  await screen.findByLabelText('Pickup town')
  fill('Pickup town', 'perinthalmanna')
  fill('Pickup address', '12 Market Road')
  fill('Delivery town', 'kozhikode')
  fill('Delivery address', '7 Beach Road')
  fill('What are you sending?', 'furniture')
  fill('Description', 'A sofa and two chairs')
  fill('Total weight in kg', '200')
  fill('Number of items', '3')
}
const seePrice = () => user.click(screen.getByRole('button', { name: 'See the price' }))

// Newer browsers return a promise here, which must not end up as the cleanup of an effect.
beforeEach(() => vi.stubGlobal('scrollTo', () => Promise.resolve()))
afterEach(() => vi.unstubAllGlobals())

it('books at the price the customer saw', async () => {
  const { router, sent } = open()
  await fillForm()
  await user.click(screen.getByRole('switch', { name: /Help with loading/ }))
  await seePrice()
  await user.click(await screen.findByRole('button', { name: 'Book at ₹1,770' }))
  expect(await screen.findByText('The booking')).toBeInTheDocument()
  expect(router.state.location.pathname).toBe('/goods/bookings/GTNEW234')
  expect(sent('/goods/bookings')[0]?.body).toEqual({
    pickup: { place: 'perinthalmanna', address: '12 Market Road' },
    delivery: { place: 'kozhikode', address: '7 Beach Road' },
    timing: { type: 'immediate' },
    goods: {
      type: 'furniture',
      description: 'A sofa and two chairs',
      weightKg: 200,
      itemCount: 3,
      photoIds: [],
    },
    vehicleCategory: 'mini-truck',
    loadingAssistance: true,
    unloadingAssistance: false,
    instructions: '',
    pricingMode: 'fixed',
    expectedTotal: 1770,
  })
})

it('asks for an estimate without the address', async () => {
  const { sent } = open()
  await fillForm()
  await seePrice()
  await screen.findByText('Estimated price')
  expect(sent('/goods/estimate')[0]?.body).toEqual({
    pickup: { place: 'perinthalmanna' },
    delivery: { place: 'kozhikode' },
    weightKg: 200,
    vehicleCategory: 'mini-truck',
    loadingAssistance: false,
    unloadingAssistance: false,
  })
})

it('offers only quotes when there is no price, with the reason', async () => {
  const { sent } = open({ 'POST /goods/estimate': { data: NEEDS_QUOTE } })
  await fillForm()
  await seePrice()
  expect(await screen.findByText(/There is no set price for this vehicle yet/)).toBeInTheDocument()
  expect(screen.getByText(/No suitable driver is available/)).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: /Book at/ })).not.toBeInTheDocument()
  await user.click(screen.getByRole('button', { name: 'Ask drivers for quotes' }))
  await screen.findByText('The booking')
  const body = sent('/goods/bookings')[0]?.body as Record<string, unknown>
  expect(body.pricingMode).toBe('quote')
  expect(body).not.toHaveProperty('expectedTotal')
})

it('shows the new price when it changed, and books nothing by itself', async () => {
  let total = 1770
  const message = 'The estimated price has just changed. Check it and try again.'
  const { sent } = open({
    'POST /goods/estimate': () => ({
      data: { ...ESTIMATED, estimate: { ...ESTIMATED.estimate, total } },
    }),
    'POST /goods/bookings': () => {
      total = 1900
      return { status: 409, data: { message } }
    },
  })
  await fillForm()
  await seePrice()
  await user.click(await screen.findByRole('button', { name: 'Book at ₹1,770' }))
  expect(await screen.findByRole('button', { name: 'Book at ₹1,900' })).toBeInTheDocument()
  expect(screen.getByText(message)).toBeInTheDocument()
  expect(sent('/goods/bookings')).toHaveLength(1)
})

it('takes a refused detail back to its field and keeps everything typed', async () => {
  const message = 'Leave out phone numbers, email addresses and links.'
  open({
    'POST /goods/bookings': {
      status: 400,
      data: { message: 'Validation failed', errors: [{ path: 'goods.description', message }] },
    },
  })
  await fillForm()
  await seePrice()
  await user.click(await screen.findByRole('button', { name: 'Ask drivers for quotes' }))
  expect(await screen.findByText('Some details need a change')).toBeInTheDocument()
  await user.click(screen.getByRole('button', { name: 'Change details' }))
  await waitFor(() => expect(screen.getByLabelText('Description')).toBeVisible())
  expect(screen.getByLabelText('Description')).toBeInvalid()
  expect(screen.getByLabelText('Description')).toHaveValue('A sofa and two chairs')
  expect(screen.getByLabelText('Pickup town')).toHaveValue('perinthalmanna')
})

it('sends a place outside the list, a set time, sizes and another contact', async () => {
  const { sent } = open()
  await fillForm()
  fill('Pickup town', 'elsewhere')
  fill('Name of the place', 'Nilambur')
  await user.selectOptions(screen.getByLabelText('District'), 'malappuram')
  await user.click(screen.getByRole('button', { name: 'Choose a time' }))
  const date = new Date(Date.now() + 2 * 86_400_000).toISOString().slice(0, 10)
  fill('Date', date)
  fill('Time', '09:30')
  fill('Length in cm', '200')
  await seePrice()
  expect(screen.getByText('Enter all three sizes, or none')).toBeInTheDocument()
  expect(sent('/goods/estimate')).toHaveLength(0)

  fill('Width in cm', '90')
  fill('Height in cm', '80')
  await user.click(screen.getByRole('switch', { name: /Someone else/ }))
  fill('Contact’s name', 'Test Contact')
  fill('Contact’s mobile number', '9000000003')
  await seePrice()
  await user.click(await screen.findByRole('button', { name: 'Ask drivers for quotes' }))
  await screen.findByText('The booking')
  expect(sent('/goods/bookings')[0]?.body).toMatchObject({
    pickup: { locality: 'Nilambur', district: 'malappuram' },
    timing: { type: 'scheduled', date, time: 570 },
    goods: { dimensions: { lengthCm: 200, widthCm: 90, heightCm: 80 } },
    contact: { name: 'Test Contact', phone: '9000000003' },
  })
})

it('uploads a private photo and shows it from this device', async () => {
  vi.stubGlobal('fetch', vi.fn(() => Promise.resolve(new Response('{"public_id":"folder/file"}'))))
  URL.createObjectURL = () => 'blob:preview'
  URL.revokeObjectURL = () => undefined
  const { sent } = open({
    'POST /uploads/sign': {
      data: {
        uploadUrl: 'https://api.cloudinary.com/v1_1/test/image/upload',
        publicId: 'folder/file',
        maxBytes: 5_000_000,
        allowedMimeTypes: ['image/jpeg'],
        resourceType: 'image',
      },
    },
    'POST /uploads/finalize': { data: { id: 'f1' } },
  })
  await fillForm()
  await user.upload(
    screen.getByLabelText('Goods photo file'),
    new File(['x'], 'sofa.jpg', { type: 'image/jpeg' }),
  )
  expect(await screen.findByAltText('Goods photo 1')).toHaveAttribute('src', 'blob:preview')
  expect(sent('/uploads/sign')[0]?.body).toMatchObject({ purpose: 'goods_photo' })
  await seePrice()
  await user.click(await screen.findByRole('button', { name: 'Ask drivers for quotes' }))
  await screen.findByText('The booking')
  expect(sent('/goods/bookings')[0]?.body).toMatchObject({ goods: { photoIds: ['f1'] } })
})

it('says when goods transport is not open yet', async () => {
  open({ 'GET /goods/categories': { data: [] } })
  expect(await screen.findByText('Not open yet')).toBeInTheDocument()
})
