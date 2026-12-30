import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, expect, it, vi } from 'vitest'
import { AdminGoodsProviderPage } from '@/pages/admin/goods/AdminGoodsProviderPage'
import { ADMIN_CATEGORIES, ADMIN_PROVIDER } from '@/test/adminGoodsData'
import { answerApi, renderRoutes } from '@/test/render'
import type { AdminGoodsProvider } from '@/types/adminGoods'

const URL = '/admin/goods/providers/p1'

function open(provider: AdminGoodsProvider, answers: Parameters<typeof answerApi>[0] = {}) {
  const state = { provider }
  const calls = answerApi({
    [`GET ${URL}`]: () => ({ data: state.provider }),
    'GET /admin/goods/categories': { data: ADMIN_CATEGORIES },
    ...answers,
  })
  renderRoutes([{ path: '/admin/goods/providers/:userId', element: <AdminGoodsProviderPage /> }], URL)
  return { calls, state, changes: () => calls.filter(({ method }) => method !== 'GET') }
}

const user = userEvent.setup()
const giveReason = async (text: string, button: string) => {
  const sheet = within(screen.getByRole('dialog'))
  await user.type(sheet.getByLabelText('Reason'), text)
  await user.click(sheet.getByRole('button', { name: button }))
}

afterEach(() => vi.restoreAllMocks())

it('verifies a waiting provider', async () => {
  const { changes, state } = open(ADMIN_PROVIDER, {
    [`PATCH ${URL}/verification`]: () => {
      state.provider = { ...ADMIN_PROVIDER, verificationStatus: 'verified' }
      return { data: state.provider }
    },
  })
  await user.click(await screen.findByRole('button', { name: 'Verify provider' }))
  expect(await screen.findByText('Verified')).toBeInTheDocument()
  expect(changes()[0]?.body).toEqual({ status: 'verified' })
  expect(screen.queryByRole('button', { name: 'Verify provider' })).not.toBeInTheDocument()
})

it('shows why the API refuses to verify', async () => {
  const message = 'Approve a goods vehicle first'
  open(ADMIN_PROVIDER, { [`PATCH ${URL}/verification`]: { status: 409, data: { message } } })
  await user.click(await screen.findByRole('button', { name: 'Verify provider' }))
  expect(await screen.findByText(message)).toBeInTheDocument()
})

it('rejects a provider only with a reason', async () => {
  const { changes } = open(ADMIN_PROVIDER, {
    [`PATCH ${URL}/verification`]: { data: ADMIN_PROVIDER },
  })
  await user.click(await screen.findByRole('button', { name: 'Reject provider' }))
  expect(changes()).toHaveLength(0)
  await giveReason('Name does not match', 'Reject')
  await waitFor(() =>
    expect(changes()[0]?.body).toEqual({ status: 'rejected', reason: 'Name does not match' }),
  )
})

it('offers no decision on a provider who has not asked for one', async () => {
  open({ ...ADMIN_PROVIDER, verificationStatus: 'unverified' })
  expect(await screen.findByText(/has to ask for verification/)).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: 'Verify provider' })).not.toBeInTheDocument()
  expect(screen.queryByRole('button', { name: 'Reject provider' })).not.toBeInTheDocument()
})

it('approves the version of the vehicle that was looked at', async () => {
  const message = 'This vehicle’s details just changed. Review them again.'
  const { changes } = open(ADMIN_PROVIDER, {
    'PATCH /admin/goods/vehicles/v1': { status: 409, data: { message } },
  })
  await user.click(await screen.findByRole('button', { name: 'Approve vehicle' }))
  expect(await screen.findByText(message)).toBeInTheDocument()
  expect(changes()[0]?.body).toEqual({ status: 'approved', revision: 4 })
})

it('approves again only when a newer insurance is accepted', async () => {
  const vehicle = { ...ADMIN_PROVIDER.vehicles[0]!, status: 'approved' as const, insuredUntil: '2089-01-01' }
  const [licence, registration, insurance] = ADMIN_PROVIDER.documents
  const { state } = open({ ...ADMIN_PROVIDER, vehicles: [vehicle] })
  await screen.findByRole('button', { name: 'Reject vehicle' })
  expect(screen.queryByRole('button', { name: 'Approve again' })).not.toBeInTheDocument()

  state.provider = {
    ...state.provider,
    documents: [licence!, registration!, { ...insurance!, status: 'approved' }],
  }
  // Any change reloads the page's data.
  await user.click(screen.getByRole('button', { name: 'Suspend from goods jobs' }))
  await giveReason('Unsafe loading', 'Suspend')
  expect(await screen.findByRole('button', { name: 'Approve again' })).toBeInTheDocument()
})

it('reviews papers through the shared document endpoint', async () => {
  const { changes } = open(ADMIN_PROVIDER, { 'PATCH /admin/documents/d1': { data: {} } })
  const licence = (await screen.findByText('Driving licence', { selector: 'p' })).closest('li')!
  await user.click(within(licence).getByRole('button', { name: 'Approve' }))
  await waitFor(() =>
    expect(changes()[0]).toMatchObject({ url: '/admin/documents/d1', body: { status: 'approved' } }),
  )
})

it('opens a paper in a tab it can still control', async () => {
  const tab = { opener: window, location: { href: '' }, close: vi.fn() }
  const openTab = vi.spyOn(window, 'open').mockReturnValue(tab as unknown as Window)
  open(ADMIN_PROVIDER, {
    'GET /admin/documents/d1/download': { data: { url: 'https://files.example.com/signed' } },
  })
  const licence = (await screen.findByText('Driving licence', { selector: 'p' })).closest('li')!
  await user.click(within(licence).getByRole('button', { name: 'Open document' }))
  await waitFor(() => expect(tab.location.href).toBe('https://files.example.com/signed'))
  expect(tab.opener).toBeNull()
  expect(openTab).toHaveBeenCalledExactlyOnceWith('about:blank', '_blank')
})

it('lifts a suspension', async () => {
  const { changes } = open(
    { ...ADMIN_PROVIDER, isSuspended: true, suspensionReason: 'Unsafe loading' },
    { [`PATCH ${URL}/suspension`]: { data: ADMIN_PROVIDER } },
  )
  expect(await screen.findByText('Unsafe loading')).toBeInTheDocument()
  await user.click(screen.getByRole('button', { name: 'Lift suspension' }))
  await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Lift it' }))
  await waitFor(() => expect(changes()[0]?.body).toEqual({ isSuspended: false }))
})
