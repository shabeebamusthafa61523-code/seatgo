import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, it } from 'vitest'
import { GoodsDriverPage } from '@/pages/driver/goods/GoodsDriverPage'
import { CATEGORIES, DOCUMENTS, PROVIDER, VEHICLE } from '@/test/goodsData'
import { answerApi, renderRoutes } from '@/test/render'
import type { GoodsProvider } from '@/types/goods'

const open = () => renderRoutes([{ path: '/driver/goods', element: <GoodsDriverPage /> }], '/driver/goods')

const registered = (provider: Partial<GoodsProvider> = {}) => ({
  'GET /driver/goods/profile': { data: { ...PROVIDER, ...provider } },
  'GET /driver/goods/vehicles': { data: [VEHICLE] },
  'GET /driver/goods/documents': { data: DOCUMENTS },
  'GET /goods/categories': { data: CATEGORIES },
})

it('registers a driver who chooses an area', async () => {
  let provider: GoodsProvider | undefined
  const calls = answerApi({
    ...registered(),
    'GET /driver/goods/profile': () =>
      provider ? { data: provider } : { status: 404, data: { message: 'Register first' } },
    'GET /driver/goods/vehicles': { data: [] },
    'GET /driver/goods/documents': { data: [] },
    'POST /driver/goods/profile': (body) => {
      provider = { ...PROVIDER, licence: null, ...(body as object) }
      return { status: 201, data: provider }
    },
  })
  open()
  const register = await screen.findByRole('button', { name: 'Register' })
  expect(register).toBeDisabled()

  const user = userEvent.setup()
  await user.click(screen.getByRole('checkbox', { name: 'Wayanad' }))
  await user.click(screen.getByRole('checkbox', { name: 'Kochi' }))
  await user.click(register)

  expect(await screen.findByText('Wayanad district, Kochi')).toBeInTheDocument()
  expect(calls.find(({ method }) => method === 'POST')?.body).toEqual({
    operatingDistricts: ['wayanad'],
    operatingPlaces: ['kochi'],
  })
  expect(screen.getByRole('button', { name: 'Request verification' })).toBeDisabled()
})

it('shows a problem with loading instead of the registration form', async () => {
  answerApi({ 'GET /driver/goods/profile': { status: 503, data: { message: 'Down for repairs' } } })
  open()
  expect(await screen.findByText('Down for repairs')).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: 'Register' })).not.toBeInTheDocument()
})

it('asks for verification once every step is done, and shows a refusal', async () => {
  const calls = answerApi({
    ...registered(),
    'POST /driver/goods/verification': { status: 409, data: { message: 'A driving licence document is needed' } },
  })
  open()
  await userEvent.click(await screen.findByRole('button', { name: 'Request verification' }))
  expect(await screen.findByText('A driving licence document is needed')).toBeInTheDocument()
  expect(calls.some(({ url }) => url === '/driver/goods/verification')).toBe(true)
})

it.each([
  ['pending', 'Being checked'],
  ['verified', 'Verified'],
] as const)('a %s provider sees the state and cannot ask again', async (verificationStatus, label) => {
  answerApi(registered({ verificationStatus }))
  open()
  expect((await screen.findAllByText(label)).length).toBeGreaterThan(0)
  expect(screen.queryByRole('button', { name: 'Request verification' })).not.toBeInTheDocument()
})

it('shows why a provider was not approved', async () => {
  answerApi(registered({ verificationStatus: 'rejected', verificationNote: 'The photo is blurred' }))
  open()
  expect(await screen.findByText('The photo is blurred')).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Request verification' })).toBeEnabled()
})

it('only a verified provider can become available', async () => {
  answerApi(registered())
  open()
  expect(await screen.findByText(/once SeatGo has verified you/)).toBeInTheDocument()
  expect(screen.queryByRole('switch')).not.toBeInTheDocument()
})

it('turns availability on, and back off when that is refused', async () => {
  let isAvailable = false
  let refuse = false
  answerApi({
    ...registered(),
    'GET /driver/goods/profile': () => ({
      data: { ...PROVIDER, verificationStatus: 'verified', isAvailable },
    }),
    'PUT /driver/goods/availability': (body) => {
      if (refuse) return { status: 403, data: { message: 'Your goods transport account is suspended' } }
      isAvailable = (body as { isAvailable: boolean }).isAvailable
      return { data: PROVIDER }
    },
  })
  open()
  const user = userEvent.setup()
  await user.click(await screen.findByRole('switch'))
  await waitFor(() => expect(screen.getByRole('switch')).toBeChecked())
  refuse = true
  await user.click(screen.getByRole('switch'))
  expect(await screen.findByText('Your goods transport account is suspended')).toBeInTheDocument()
  expect(screen.getByRole('switch')).toBeChecked()
})

it('tells a suspended provider why', async () => {
  answerApi(
    registered({ verificationStatus: 'verified', isSuspended: true, suspensionReason: 'Unsafe loading' }),
  )
  open()
  expect(await screen.findByRole('alert')).toHaveTextContent('Unsafe loading')
  expect(screen.queryByRole('switch')).not.toBeInTheDocument()
})
