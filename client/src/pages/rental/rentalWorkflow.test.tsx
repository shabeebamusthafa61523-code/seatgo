import { screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { toDateTimeInput } from '@/lib/dateTime'
import { operatorApi, renterApi } from '@/services/rental.api'
import { answerApi } from '@/test/render'
import { confirm, connectServices, dialog, openApp, press, sampleOf, type, user } from '@/test/services'
import { signInAs } from '@/test/signIn'

vi.mock('@/services/upload.service', () => ({ uploadFile: () => Promise.resolve({ id: 'file-9' }) }))
vi.setConfig({ testTimeout: 20_000 })
beforeEach(async () => {
  connectServices()
  URL.createObjectURL = () => 'blob:preview'
  URL.revokeObjectURL = () => undefined
  await signInAs('passenger')
})

const DAY = 86_400_000
/** Whole minutes, as a date field gives them. */
const inDays = (days: number) => Math.floor((Date.now() + days * DAY) / 60_000) * 60_000
const VEHICLE = sampleOf(renterApi.vehicle)
const BOOKING = sampleOf(operatorApi.booking)
const VERIFICATION = sampleOf(renterApi.verification)
const CODE = BOOKING.id
const OWN = `/rentals/bookings/${CODE}`
const WORK = `/provider/rentals/bookings/${CODE}`
const START = inDays(2)
const END = inDays(3)
const SEARCH = `pickup=Perinthalmanna&startsAt=${START}&endsAt=${END}&passengers=4`
const photo = () => new File(['x'], 'side.jpg', { type: 'image/jpeg' })
const attach = async (label: string | RegExp) => {
  const input = screen.getByRole('dialog').querySelector<HTMLInputElement>('input[type=file]')
  if (!input) throw new Error(`No file field for ${String(label)}`)
  await user.upload(input, photo())
}

describe('customer', () => {
  const CATALOGUE = {
    'GET /rentals/categories': { data: sampleOf(renterApi.categories) },
    'GET /rentals/search': { data: sampleOf(renterApi.search) },
    'GET /rentals/vehicles/rental-1': { data: VEHICLE },
  }

  it('checks the dates, searches and opens a vehicle', async () => {
    const calls = answerApi(CATALOGUE)
    const router = openApp('/rental')
    await press('Search vehicles')
    expect(await screen.findByText('Enter where you want to start')).toBeInTheDocument()
    type('Pickup place', 'Perinthalmanna')
    type('Pickup', toDateTimeInput(END))
    type('Return', toDateTimeInput(START))
    await press('Search vehicles')
    expect(await screen.findByText('Must be after the start')).toBeInTheDocument()
    type('Pickup', toDateTimeInput(START))
    type('Return', toDateTimeInput(END))
    await press('Search vehicles')
    const link = await screen.findByRole('link', { name: 'Sample SUV' })
    // Self-drive is not approved, so a vehicle without a chauffeur never appears.
    expect(screen.queryByText('Sample car without chauffeur')).not.toBeInTheDocument()
    expect(calls.find(({ url }) => url === '/rentals/search')?.params).toEqual({
      page: 1, pickup: 'Perinthalmanna', startsAt: START, endsAt: END, passengers: 4,
    })
    await user.click(link)
    expect(await screen.findByRole('heading', { level: 1, name: 'Sample SUV' })).toBeInTheDocument()
    expect(screen.getByText('200 km')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Book with chauffeur' })).toHaveAttribute('href', expect.stringContaining(`startsAt=${START}`))
    expect(router.state.location.search).toContain(`endsAt=${END}`)
  })

  it('filters the results', async () => {
    const calls = answerApi(CATALOGUE)
    openApp(`/rental/search?${SEARCH}`)
    await press(/Filters/)
    type('Highest price in ₹', '6000', dialog())
    await user.click(dialog().getByRole('switch', { name: /Air conditioning/ }))
    await confirm('Show vehicles')
    expect(await screen.findByRole('button', { name: 'Filters (2)' })).toBeInTheDocument()
    await waitFor(() => expect(calls.at(-1)?.params).toMatchObject({ maxPrice: 6000, hasAc: true }))
  })

  /** Up to the documents. */
  async function startBooking() {
    openApp(`/rental/vehicles/rental-1/book?${SEARCH}`)
    await press('Continue')
    await press('Continue with a chauffeur')
    type('Passengers', '9')
    await press('Continue')
    expect(await screen.findByText('This vehicle has 6 seats')).toBeInTheDocument()
    type('Passengers', '4')
    await press('Continue')
    await screen.findByText(/Step 4 of 7/)
    await press('Continue')
    await screen.findByText(/Step 5 of 7/)
  }

  it('books after verification, terms and price, and goes to payment', async () => {
    const calls = answerApi({
      ...CATALOGUE,
      'GET /rentals/verification': { data: { ...VERIFICATION, status: 'verified' } },
      'POST /rentals/quote': { data: sampleOf(renterApi.quote) },
      'POST /rentals/bookings': { data: { ...BOOKING, status: 'pending_payment' } },
      [`GET ${OWN}`]: { data: { ...BOOKING, status: 'pending_payment' } },
      [`POST ${OWN}/payments`]: { data: { checkoutUrl: 'http://pay.example/1' } },
    })
    await startBooking()
    expect(await screen.findByText('You are verified. Nothing more is needed.')).toBeInTheDocument()
    await press('Continue')
    await screen.findByText(/Step 6 of 7/)
    expect(screen.getByRole('button', { name: 'Continue' })).toBeDisabled()
    await user.click(screen.getByRole('checkbox', { name: /I have read these terms/ }))
    await press('Continue')
    await press('Book and go to payment')
    // An address that is not secure is refused.
    await press('Pay ₹1,500')
    expect(await screen.findByText('The payment page is not secure')).toBeInTheDocument()
    expect(calls.find(({ method, url }) => method === 'POST' && url === '/rentals/bookings')?.body).toEqual({
      vehicleId: 'rental-1', startsAt: START, endsAt: END, pickup: { landmark: 'Perinthalmanna' }, passengers: 4,
      requestId: expect.any(String) as string, quoteId: 'quote-1', service: 'chauffeur',
      customer: { name: 'Test Person', phone: '+919876543210' }, termsVersion: 'sample-1',
    })
  })

  it('says when someone else was faster', async () => {
    answerApi({
      ...CATALOGUE,
      'GET /rentals/verification': { data: { ...VERIFICATION, status: 'pending' } },
      'POST /rentals/quote': { data: sampleOf(renterApi.quote) },
      'POST /rentals/bookings': { status: 409, data: { message: 'This vehicle was just booked.' } },
    })
    await startBooking()
    await press('Continue')
    await user.click(await screen.findByRole('checkbox', { name: /I have read these terms/ }))
    await press('Continue')
    await press('Book and go to payment')
    expect(await screen.findByText('This vehicle was just booked.')).toBeInTheDocument()
  })

  it('stops an unverified customer until the papers are sent', async () => {
    const state = { verification: VERIFICATION }
    const calls = answerApi({
      ...CATALOGUE,
      'GET /rentals/verification': () => ({ data: state.verification }),
      'PUT /rentals/verification/identity': () => {
        state.verification = { ...state.verification, identity: { fullName: 'Test Person' } }
        return { data: state.verification }
      },
      'POST /rentals/verification/documents': () => {
        state.verification = { ...state.verification, documents: [{ id: 'd1', kind: 'licence', status: 'pending', submittedAt: 1 }] }
        return { data: state.verification.documents[0] }
      },
      'POST /rentals/verification/submit': () => {
        state.verification = { ...state.verification, status: 'pending' }
        return { data: state.verification }
      },
    })
    await startBooking()
    expect(await screen.findByRole('button', { name: 'Continue' })).toBeDisabled()
    // Only what the API asks for.
    expect(screen.queryByLabelText('Date of birth')).not.toBeInTheDocument()
    type('Name as on your document', 'Test Person')
    await press('Save details')
    await press('Upload Sample licence')
    expect(await screen.findByText('Enter when it ends, then upload it')).toBeInTheDocument()
    type('Valid until', '2099-01-01')
    await press('Upload Sample licence')
    await user.upload(screen.getByLabelText('Sample licence file'), photo())
    await waitFor(() => expect(screen.getByRole('button', { name: 'Ask SeatGo to check' })).toBeEnabled())
    await press('Ask SeatGo to check')
    await confirm('Send')
    await waitFor(() => expect(screen.getByRole('button', { name: 'Continue' })).toBeEnabled())
    expect(calls.find(({ url }) => url === '/rentals/verification/documents')?.body).toEqual({
      kind: 'licence', fileId: 'file-9', expiresOn: '2099-01-01',
    })
  })

  it('shows why a document was refused and lets the customer send it again', async () => {
    answerApi({
      'GET /rentals/verification': {
        data: { ...VERIFICATION, status: 'rejected', rejectionReason: 'Licence not readable', documents: [{ id: 'd1', kind: 'licence', status: 'rejected', rejectionReason: 'Too dark', submittedAt: 1 }] },
      },
    })
    openApp('/rental/verification')
    expect(await screen.findByText('Licence not readable')).toBeInTheDocument()
    expect(screen.getByText('Too dark')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Replace Sample licence' })).toBeEnabled()
    expect(screen.getByRole('button', { name: 'Ask SeatGo to check' })).toBeDisabled()
  })

  it('asks for more time after seeing the price', async () => {
    const trip = { ...BOOKING, status: 'handed_over', endsAt: END, due: undefined, extensions: [], claims: [] }
    const state: { booking: object } = { booking: trip }
    const calls = answerApi({
      [`GET ${OWN}`]: () => ({ data: state.booking }),
      [`POST ${OWN}/extensions/check`]: { data: sampleOf(renterApi.checkExtension) },
      [`POST ${OWN}/extensions`]: () => {
        state.booking = { ...trip, extensions: [{ id: 'e1', endsAt: inDays(4), status: 'requested' }] }
        return { data: state.booking }
      },
    })
    openApp(`/rental/bookings/${CODE}`)
    await press('Ask for more time')
    type('New return', toDateTimeInput(inDays(1)), dialog())
    await user.click(dialog().getByRole('button', { name: 'Check price' }))
    expect(await dialog().findByText('Must be later than your return now')).toBeInTheDocument()
    const later = inDays(4)
    type('New return', toDateTimeInput(later), dialog())
    await user.click(dialog().getByRole('button', { name: 'Check price' }))
    expect(await dialog().findByText('Quoted total')).toBeInTheDocument()
    await confirm('Send request')
    expect(calls.find(({ url }) => url === `${OWN}/extensions`)?.body).toEqual({ endsAt: later })
    expect(await screen.findByText('requested')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Ask for more time' })).not.toBeInTheDocument()
  })
})

describe('operator', () => {
  it('accepts a request and names the chauffeur', async () => {
    const state = { booking: { ...BOOKING, status: 'pending_approval', condition: {}, claims: [] } }
    const calls = answerApi({
      [`GET ${WORK}`]: () => ({ data: state.booking }),
      [`POST ${WORK}/approve`]: () => {
        state.booking = { ...state.booking, status: 'confirmed' }
        return { data: state.booking }
      },
    })
    openApp(`/rental/operator/bookings/${CODE}`)
    await press('Accept')
    await user.click(dialog().getByRole('button', { name: 'Accept booking' }))
    expect(await dialog().findByText('Enter the name')).toBeInTheDocument()
    type('Chauffeur', 'Test Driver', dialog())
    type(/mobile number/, '9000000004', dialog())
    await confirm('Accept booking')
    expect(await screen.findByText('Handover')).toBeInTheDocument()
    expect(calls.find(({ method }) => method === 'POST')?.body).toEqual({ chauffeurName: 'Test Driver', chauffeurPhone: '9000000004' })
  })

  it('hands over, takes back and checks the vehicle', async () => {
    const report = BOOKING.condition.pickup!
    const state: { booking: typeof BOOKING } = { booking: { ...BOOKING, status: 'confirmed', condition: {}, claims: [] } }
    const sent: unknown[] = []
    const record = (stage: 'pickup' | 'return') => (body: unknown) => {
      sent.push(body)
      state.booking = { ...state.booking, condition: { ...state.booking.condition, [stage]: { ...report, customerAnswer: undefined } } }
      return { data: state.booking }
    }
    answerApi({
      [`GET ${WORK}`]: () => ({ data: state.booking }),
      [`POST ${WORK}/condition/pickup`]: record('pickup'),
      [`POST ${WORK}/condition/return`]: record('return'),
      [`POST ${WORK}/status`]: (body) => {
        sent.push(body)
        state.booking = { ...state.booking, ...(body as { status: 'returned' }) }
        return { data: state.booking }
      },
    })
    openApp(`/rental/operator/bookings/${CODE}`)
    await press('Record condition before the trip')
    type('Odometer in km', '45210', dialog())
    type(/Fuel or charge/, '120', dialog())
    await user.click(dialog().getByRole('button', { name: 'Save report' }))
    expect(await dialog().findByText('Enter 0 to 100')).toBeInTheDocument()
    type(/Fuel or charge/, '80', dialog())
    await user.click(dialog().getByRole('button', { name: 'Save report' }))
    expect(await dialog().findByText('Add at least one photo')).toBeInTheDocument()
    await attach('Photos')
    await waitFor(() => expect(dialog().getByRole('button', { name: 'Save report' })).toBeEnabled())
    await confirm('Save report')
    // The trip cannot start before the customer has looked at the report.
    expect(await screen.findByText(/Wait until the customer has looked/)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Start the trip' })).not.toBeInTheDocument()

    state.booking = { ...state.booking, condition: { pickup: report } }
    // The page asks again when someone returns to it, and every 15 seconds.
    window.dispatchEvent(new Event('visibilitychange'))
    await press('Start the trip')
    await confirm('Start')
    await press('Record condition after the trip')
    type('Odometer in km', '45480', dialog())
    type(/Fuel or charge/, '60', dialog())
    await attach('Photos')
    await waitFor(() => expect(dialog().getByRole('button', { name: 'Save report' })).toBeEnabled())
    await confirm('Save report')
    await press('The vehicle is back')
    await confirm('End trip')
    await press('No new damage')
    await confirm('Finish')
    expect(sent).toEqual([
      { odometerKm: 45210, fuelPercent: 80, checklist: [], photoIds: ['file-9'] },
      { status: 'handed_over' },
      { odometerKm: 45480, fuelPercent: 60, checklist: [], photoIds: ['file-9'] },
      { status: 'returned' },
      { status: 'inspected' },
    ])
  })

  it('does not block a time that is taken', async () => {
    const blocks = [{ id: 'b1', kind: 'booking', startsAt: START, endsAt: END }]
    const calls = answerApi({
      'GET /provider/rentals/vehicles': { data: sampleOf(operatorApi.vehicles) },
      'GET /provider/rentals/vehicles/rental-1/blocks': { data: blocks },
      'POST /provider/rentals/vehicles/rental-1/blocks': { data: blocks[0] },
    })
    openApp('/rental/operator/calendar')
    await press('Block a time')
    type('Reason', 'maintenance', dialog())
    type('From', toDateTimeInput(inDays(1)), dialog())
    type('Until', toDateTimeInput(END), dialog())
    await user.click(dialog().getByRole('button', { name: 'Block' }))
    expect(await dialog().findByText(/This overlaps with: Booking/)).toBeInTheDocument()
    expect(calls.some(({ method }) => method === 'POST')).toBe(false)
    // One may start when the other ends.
    type('From', toDateTimeInput(END), dialog())
    type('Until', toDateTimeInput(inDays(5)), dialog())
    await confirm('Block')
    expect(calls.find(({ method }) => method === 'POST')?.body).toEqual({ kind: 'maintenance', startsAt: END, endsAt: inDays(5) })
  })
})

describe('admin', () => {
  it('decides a damage claim within its limits', async () => {
    await signInAs('admin')
    const contested = { ...BOOKING, claims: [{ ...BOOKING.claims[0]!, status: 'contested', response: 'It was there before' }] }
    const state = { booking: contested }
    const calls = answerApi({
      [`GET /admin/rentals/bookings/${CODE}`]: () => ({ data: state.booking }),
      'PATCH /admin/rentals/claims/claim-1': (body) => {
        state.booking = { ...contested, claims: [{ ...contested.claims[0]!, status: 'decided', decision: { ...(body as { amount: number; reason: string }), at: 1 } }] }
        return { data: state.booking }
      },
    })
    openApp(`/admin/rentals/bookings/${CODE}`)
    expect(await screen.findByText('It was there before')).toBeInTheDocument()
    expect(screen.getByText('Condition at pickup')).toBeInTheDocument()
    expect(screen.getByText('Condition at return')).toBeInTheDocument()
    await press('Decide this claim')
    type(/Keep from the deposit/, '1900', dialog())
    type('Reason', 'Half of it is new damage', dialog())
    await user.click(dialog().getByRole('button', { name: 'Save decision' }))
    expect(await dialog().findByText('Must not be more than the claim or the deposit')).toBeInTheDocument()
    type(/Keep from the deposit/, '900', dialog())
    await confirm('Save decision')
    expect(await screen.findByText(/SeatGo keeps ₹900/)).toBeInTheDocument()
    expect(calls.find(({ method }) => method === 'PATCH')?.body).toEqual({ amount: 900, reason: 'Half of it is new damage' })
  })

  it('cannot be opened by a customer, and nothing is loaded', async () => {
    const calls = answerApi({})
    openApp('/admin/rentals/claims')
    expect(await screen.findByText('Only SeatGo admins can open this page.')).toBeInTheDocument()
    expect(calls).toHaveLength(0)
  })
})
