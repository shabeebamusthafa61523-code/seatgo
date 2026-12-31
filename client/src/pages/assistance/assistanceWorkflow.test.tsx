import { screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { adminApi, customerApi, providerApi } from '@/services/assistance.api'
import { answerApi } from '@/test/render'
import { confirm, connectServices, dialog, openApp, press, sampleOf, stubPosition, type, user } from '@/test/services'
import { signInAs } from '@/test/signIn'

vi.setConfig({ testTimeout: 20_000 })
beforeEach(async () => {
  connectServices()
  stubPosition({ lat: 10.97, lng: 76.22, accuracy: 20 })
  await signInAs('passenger')
})

const REQUEST = sampleOf(customerApi.request)
const URL = `/assistance/requests/${REQUEST.id}`
const JOB = sampleOf(providerApi.job)
const JOB_URL = `/provider/assistance/jobs/${JOB.id}`

describe('customer', () => {
  const FORM = {
    'GET /assistance/services': { data: sampleOf(customerApi.services) },
    'GET /assistance/vehicles': { data: sampleOf(customerApi.vehicles) },
    'POST /assistance/estimate': { data: sampleOf(customerApi.estimate) },
    [`GET ${URL}`]: { data: { ...REQUEST, status: 'searching', helper: undefined, extras: [] } },
  }

  /** Puncture help, up to the last step. */
  async function fillIn() {
    openApp('/assistance/new')
    await user.click(await screen.findByRole('radio', { name: /Puncture repair/ }, { timeout: 8000 }))
    await press('Continue')
    await user.click(await screen.findByRole('radio', { name: /Sample hatchback/ }))
    await press('Continue')
    await press('Use my current location')
    await press('This is the right place')
    // A pin alone is hard to find on the road.
    expect(await screen.findByText('Add a landmark, so that the provider finds you')).toBeInTheDocument()
    type('Where is the vehicle?', 'Next to the bus stand')
    await press('This is the right place')
    await press('Continue without photos')
    await press('Continue')
    expect(await screen.findByText('Describe the problem in at least 5 characters')).toBeInTheDocument()
    type('What is wrong?', 'Front tyre is flat')
    type('Are you in a safe place?', 'no')
    await press('Continue')
    type('Mobile number', '12345')
    await press('Continue')
    expect(await screen.findByText('Enter a 10-digit Indian mobile number')).toBeInTheDocument()
    type('Mobile number', '98765 43210')
    await press('Continue')
    expect(await screen.findByText('Estimated total')).toBeInTheDocument()
  }

  it('asks for help with a service, a vehicle and a place', async () => {
    const calls = answerApi({ ...FORM, 'POST /assistance/requests': { data: REQUEST } })
    await fillIn()
    expect(screen.getByText(/Get everyone away from traffic first/)).toBeInTheDocument()
    await press('Ask for help')
    expect(await screen.findByText('Finding a provider')).toBeInTheDocument()
    expect(calls.find(({ method, url }) => method === 'POST' && url === '/assistance/requests')?.body).toEqual({
      service: 'puncture',
      vehicleId: 'vehicle-1',
      location: { landmark: 'Next to the bus stand', pin: { lat: 10.97, lng: 76.22 }, accuracyM: 20 },
      isSafe: false,
      description: 'Front tyre is flat',
      photoIds: [],
      contact: { name: 'Test Person', phone: '9876543210' },
    })
  })

  it('keeps everything and warns about a second request when no answer arrives', async () => {
    answerApi({ ...FORM, 'POST /assistance/requests': { status: 503, data: { message: 'SeatGo is not responding.' } } })
    await fillIn()
    await press('Ask for help')
    expect(await screen.findByText(/Look at your requests before you send it again/)).toBeInTheDocument()
    expect(screen.getByText('Front tyre is flat')).toBeInTheDocument()
  })

  it('never offers fuel delivery, and not what is unavailable', async () => {
    answerApi(FORM)
    openApp('/assistance/new?service=fuel_delivery')
    expect(await screen.findByRole('radio', { name: /Towing/ })).toBeInTheDocument()
    expect(screen.queryByText(/Fuel/)).not.toBeInTheDocument()
    expect(screen.getByRole('radio', { name: /Repair on the road/ })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Continue' })).toBeDisabled()
  })

  it('cannot skip to a later step', async () => {
    answerApi(FORM)
    openApp('/assistance/new?step=7')
    expect(await screen.findByText(/Step 1 of 7/)).toBeInTheDocument()
  })

  it.each([
    ['denied' as const, /Location access is off/],
    [{ lat: 10.97, lng: 76.22, accuracy: 900 }, /only exact to about 900 m/],
  ])('helps when the position is %s', async (position, message) => {
    stubPosition(position)
    answerApi({ ...FORM, 'GET /assistance/requests': { data: { items: [], total: 0, page: 1, limit: 20 } } })
    openApp('/assistance')
    await press('Use my current location')
    expect(await screen.findByText(message)).toBeInTheDocument()
  })

  it('approves an extra charge only after seeing the old and new total', async () => {
    const state = { request: REQUEST }
    const calls = answerApi({
      [`GET ${URL}`]: () => ({ data: state.request }),
      [`POST ${URL}/extras/extra-1/answer`]: () => {
        state.request = { ...REQUEST, extras: [{ ...REQUEST.extras[0]!, status: 'approved' }] }
        return { data: state.request }
      },
    })
    openApp(URL)
    await press('Approve')
    expect(dialog().getByText('Your total goes from ₹800 to ₹1,050.')).toBeInTheDocument()
    expect(calls.some(({ method }) => method === 'POST')).toBe(false)
    await confirm('Approve ₹250')
    expect(await screen.findByText('Approved')).toBeInTheDocument()
    expect(screen.queryByText('Your approval is needed')).not.toBeInTheDocument()
    expect(calls.find(({ method }) => method === 'POST')?.body).toEqual({ isApproved: true })
  })

  it('shows a refused change in the sheet and reloads', async () => {
    const calls = answerApi({
      [`GET ${URL}`]: { data: REQUEST },
      [`POST ${URL}/extras/extra-1/answer`]: { status: 409, data: { message: 'The provider took this back.' } },
    })
    openApp(URL)
    await press('Decline')
    await user.click(dialog().getByRole('button', { name: 'Decline' }))
    expect(await dialog().findByText('The provider took this back.')).toBeInTheDocument()
    await waitFor(() => expect(calls.filter(({ method }) => method === 'GET')).toHaveLength(2))
  })

  it('confirms the finished work and rates the provider', async () => {
    const state = { request: { ...REQUEST, status: 'completed', extras: [] } }
    const calls = answerApi({
      [`GET ${URL}`]: () => ({ data: state.request }),
      [`POST ${URL}/confirm`]: () => {
        state.request = { ...state.request, status: 'closed' }
        return { data: state.request }
      },
      [`POST ${URL}/review`]: () => {
        state.request = { ...state.request, hasReview: true }
        return { data: state.request }
      },
    })
    openApp(URL)
    await press('Confirm that it is done')
    await confirm('Yes, it is done')
    await press('Rate Sample provider')
    await user.click(dialog().getByRole('button', { name: 'Send rating' }))
    expect(await dialog().findByText('Choose 1 to 5 stars')).toBeInTheDocument()
    await user.click(dialog().getByRole('button', { name: '4 of 5' }))
    await confirm('Send rating')
    expect(calls.find(({ url }) => url.endsWith('/review'))?.body).toEqual({ rating: 4 })
  })
})

describe('provider', () => {
  const HOME = {
    'GET /provider/assistance/profile': { data: sampleOf(providerApi.profile) },
    'GET /provider/assistance/dashboard': { data: { offers: 1, completed: 3, earningsThisMonth: 0 } },
    'GET /provider/assistance/offers': { data: sampleOf(providerApi.offers) },
    [`GET ${JOB_URL}`]: { data: JOB },
  }

  it('is invited to register first', async () => {
    answerApi({ 'GET /provider/assistance/profile': { status: 404, data: { message: 'Not found' } } })
    openApp('/assistance/provider')
    expect(await screen.findByRole('link', { name: 'Register' })).toHaveAttribute('href', '/assistance/provider/register')
  })

  it('takes an offer without seeing private details before', async () => {
    const calls = answerApi({ ...HOME, 'POST /provider/assistance/offers/offer-1/accept': { data: JOB } })
    openApp('/assistance/provider')
    expect(await screen.findAllByText(/You see the exact place and number when the job is yours/)).toHaveLength(2)
    expect(document.body).not.toHaveTextContent('90000 00001')
    await press('Accept')
    await confirm('Take the job')
    expect(await screen.findByRole('link', { name: /Call \+91 90000 00001/ })).toBeInTheDocument()
    expect(calls.find(({ method }) => method === 'POST')?.body).toEqual({})
  })

  it('sends a quote when no price is set, and hears when the offer is gone', async () => {
    const calls = answerApi({
      ...HOME,
      'POST /provider/assistance/offers/offer-2/accept': { status: 409, data: { message: 'Someone else took this job.' } },
    })
    openApp('/assistance/provider')
    await press('Send a quote')
    type('What it is for', 'Repair of the tyre', dialog())
    type('Work in ₹', '0', dialog())
    type('Parts in ₹', '0', dialog())
    await user.click(dialog().getByRole('button', { name: /Take the job/ }))
    expect(await dialog().findByText('Enter an amount')).toBeInTheDocument()
    type('Work in ₹', '400', dialog())
    await user.click(dialog().getByRole('button', { name: /Take the job/ }))
    expect(await dialog().findByText('Someone else took this job.')).toBeInTheDocument()
    expect(calls.find(({ method }) => method === 'POST')?.body).toEqual({
      quote: { lines: [{ label: 'Work', amount: 400 }], note: 'Repair of the tyre' },
    })
  })

  it('works through a towing job from departure to the end', async () => {
    const state = { job: { ...JOB, status: 'assigned' } }
    const sent: unknown[] = []
    answerApi({
      [`GET ${JOB_URL}`]: () => ({ data: state.job }),
      [`POST ${JOB_URL}/status`]: (body) => {
        sent.push(body)
        state.job = { ...state.job, status: (body as { status: string }).status }
        return { data: state.job }
      },
      [`POST ${JOB_URL}/start`]: (body) => {
        if ((body as { startCode: string }).startCode !== '4821') return { status: 400, data: { message: 'This code is not right.' } }
        state.job = { ...state.job, status: 'in_progress' }
        return { data: state.job }
      },
    })
    openApp(`/assistance/provider/jobs/${JOB.id}`)
    for (const step of ['I am on my way', 'I have arrived']) {
      await press(step)
      await confirm(step)
    }
    await press('Enter start code')
    type('Start code', '1111', dialog())
    await user.click(dialog().getByRole('button', { name: 'Start work' }))
    expect(await dialog().findByText('This code is not right.')).toBeInTheDocument()
    type('Start code', '4821', dialog())
    await confirm('Start work')
    for (const step of ['Vehicle is loaded', 'Vehicle is delivered', 'Work is done']) {
      await press(step)
      await confirm(step)
    }
    expect(await screen.findByText('Waiting for the customer to confirm.')).toBeInTheDocument()
    expect(sent).toEqual(['en_route', 'arrived', 'loaded', 'delivered', 'completed'].map((status) => ({ status })))
  })

  it('asks for an extra charge and cannot finish before the answer', async () => {
    const state = { job: { ...JOB, status: 'delivered' } }
    const calls = answerApi({
      [`GET ${JOB_URL}`]: () => ({ data: state.job }),
      [`POST ${JOB_URL}/extras`]: () => {
        state.job = { ...state.job, extras: REQUEST.extras }
        return { data: state.job }
      },
    })
    openApp(`/assistance/provider/jobs/${JOB.id}`)
    await press('Ask for an extra charge')
    type('What it is for', 'New battery clamp', dialog())
    type('Work in ₹', '0', dialog())
    type('Parts in ₹', '250', dialog())
    await confirm('Ask the customer')
    expect(await screen.findByRole('button', { name: 'Work is done' })).toBeDisabled()
    expect(calls.find(({ method }) => method === 'POST')?.body).toEqual({
      reason: 'New battery clamp',
      lines: [{ label: 'Parts', amount: 250 }],
    })
  })
})

describe('admin', () => {
  it('assigns a provider to an escalated request', async () => {
    await signInAs('admin')
    const board = sampleOf(adminApi.board)
    const state = { board }
    const calls = answerApi({
      'GET /admin/assistance/board': () => ({ data: state.board }),
      'POST /admin/assistance/requests/SASAMPLE1/assign': () => {
        state.board = { ...board, requests: board.requests.slice(1) }
        return { data: {} }
      },
    })
    openApp('/admin/assistance/board')
    expect(await screen.findByText('Nobody accepted in three rounds')).toBeInTheDocument()
    await press('Assign a provider')
    await user.click(dialog().getByRole('button', { name: 'Assign' }))
    expect(await dialog().findByText('Choose a provider')).toBeInTheDocument()
    type('Provider', 'provider-1', dialog())
    type('Reason', 'Agreed by phone', dialog())
    await confirm('Assign')
    expect(await screen.findByText('Every request is being handled.')).toBeInTheDocument()
    expect(calls.find(({ method }) => method === 'POST')?.body).toEqual({ providerId: 'provider-1', reason: 'Agreed by phone' })
  })

  it('cannot be opened by a customer, and nothing is loaded', async () => {
    const calls = answerApi({})
    openApp('/admin/assistance/board')
    expect(await screen.findByText('Only SeatGo admins can open this page.')).toBeInTheDocument()
    expect(calls).toHaveLength(0)
  })
})

it('offers to try again when a page does not load', async () => {
  let isDown = true
  answerApi({
    [`GET ${URL}`]: () => (isDown ? { status: 500, data: { message: 'Internal server error' } } : { data: REQUEST }),
  })
  openApp(URL)
  expect(await screen.findByText('This didn’t load')).toBeInTheDocument()
  isDown = false
  await press('Try again')
  expect(await screen.findByText('Work is under way')).toBeInTheDocument()
})
