import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, expect, it, vi } from 'vitest'
import { GoodsVehiclePage } from '@/pages/driver/goods/GoodsVehiclePage'
import { CATEGORIES, DOCUMENTS, PROVIDER, VEHICLE } from '@/test/goodsData'
import { answerApi, renderRoutes } from '@/test/render'
import type { GoodsDocument, GoodsVehicle } from '@/types/goods'

const HOME = '/driver/goods'
const open = (path: string) =>
  renderRoutes(
    [
      { path: HOME, element: <p>Goods home</p> },
      { path: `${HOME}/vehicles/new`, element: <GoodsVehiclePage /> },
      { path: `${HOME}/vehicles/:vehicleId`, element: <GoodsVehiclePage /> },
    ],
    `${HOME}/vehicles/${path}`,
  )

const base = (vehicles: GoodsVehicle[] = [VEHICLE], documents: GoodsDocument[] = []) => ({
  'GET /driver/goods/profile': { data: PROVIDER },
  'GET /driver/goods/vehicles': { data: vehicles },
  'GET /driver/goods/documents': { data: documents },
  'GET /goods/categories': { data: CATEGORIES },
})

const upload = (purpose: string) => ({
  'POST /uploads/sign': {
    data: {
      uploadUrl: 'https://api.cloudinary.com/v1_1/test/image/upload',
      publicId: 'folder/file',
      maxBytes: 10_000_000,
      allowedMimeTypes: ['image/jpeg', 'application/pdf'],
      resourceType: 'image',
    },
  },
  'POST /uploads/finalize': { data: { id: 'f1', purpose, secureUrl: 'https://example.com/a.jpg' } },
})
const stubCloudinary = (ok: boolean) =>
  vi.stubGlobal('fetch', vi.fn(() => Promise.resolve(new Response('{"public_id":"folder/file"}', { status: ok ? 200 : 503 }))))
const photo = new File(['x'], 'paper.jpg', { type: 'image/jpeg' })

afterEach(() => vi.unstubAllGlobals())

it('sends drivers who are not registered to the registration', async () => {
  answerApi({ ...base(), 'GET /driver/goods/profile': { status: 404, data: {} } })
  open('new')
  expect(await screen.findByText('Goods home')).toBeInTheDocument()
})

it('adds a vehicle with a photo, then asks for its papers', async () => {
  stubCloudinary(true)
  const vehicles: GoodsVehicle[] = []
  const calls = answerApi({
    ...base(vehicles),
    ...upload('vehicle_photo'),
    'POST /driver/goods/vehicles': () => {
      vehicles.push(VEHICLE)
      return { status: 201, data: VEHICLE }
    },
  })
  const router = open('new')
  const user = userEvent.setup()
  await user.selectOptions(await screen.findByLabelText('Vehicle type'), 'pickup-truck')
  await user.type(screen.getByLabelText('Vehicle model'), 'Bolero Pickup')
  await user.type(screen.getByLabelText('Maximum load in kg'), '1300')
  await user.upload(screen.getByLabelText('Vehicle photo file'), photo)
  expect(await screen.findByAltText('Vehicle photo 1')).toBeInTheDocument()

  await user.type(screen.getByLabelText('Registration number'), 'nonsense')
  await user.click(screen.getByRole('button', { name: 'Add vehicle' }))
  expect(await screen.findByText('Enter a number like KL 53 M 4182')).toBeInTheDocument()
  await user.clear(screen.getByLabelText('Registration number'))
  await user.type(screen.getByLabelText('Registration number'), 'kl10g1000')
  await user.click(screen.getByRole('button', { name: 'Add vehicle' }))

  expect(await screen.findByText('Vehicle papers')).toBeInTheDocument()
  expect(router.state.location.pathname).toBe(`${HOME}/vehicles/v1`)
  expect(calls.find(({ url, method }) => method === 'POST' && url === '/driver/goods/vehicles')?.body).toEqual({
    category: 'pickup-truck',
    model: 'Bolero Pickup',
    registration: 'KL 10 G 1000',
    maxLoadKg: 1300,
    photoIds: ['f1'],
  })
})

it('shows what the API refuses next to the field', async () => {
  answerApi({
    ...base(),
    'PUT /driver/goods/vehicles/v1': {
      status: 400,
      data: { message: 'Too heavy', errors: [{ path: 'maxLoadKg', message: 'Carries at most 700 kg' }] },
    },
  })
  open('v1')
  await userEvent.click(await screen.findByRole('button', { name: 'Save changes' }))
  expect(await screen.findByText('Carries at most 700 kg')).toBeInTheDocument()
  expect(screen.getByLabelText('Maximum load in kg')).toBeInvalid()
})

it('needs an end date before the insurance can be uploaded', async () => {
  stubCloudinary(true)
  const documents: GoodsDocument[] = []
  const calls = answerApi({
    ...base([VEHICLE], documents),
    ...upload('insurance'),
    'POST /driver/goods/documents': () => {
      documents.push(DOCUMENTS[2]!)
      return { status: 201, data: DOCUMENTS[2] }
    },
  })
  open('v1')
  const heading = await screen.findByRole('heading', { name: 'Insurance' })
  const row = within(heading.closest('li')!)
  const user = userEvent.setup()
  await user.click(row.getByRole('button', { name: 'Upload Insurance' }))
  expect(row.getByText(/Enter when it ends/)).toBeInTheDocument()

  fireEvent.change(row.getByLabelText('Valid until'), { target: { value: '2090-01-01' } })
  await user.click(row.getByRole('button', { name: 'Upload Insurance' }))
  await user.upload(row.getByLabelText('Insurance file'), photo)
  expect(await row.findByText('Being checked')).toBeInTheDocument()
  expect(calls.find(({ url }) => url === '/uploads/sign')?.body).toMatchObject({ purpose: 'insurance' })
  expect(calls.find(({ url, method }) => method === 'POST' && url === '/driver/goods/documents')?.body).toEqual({
    kind: 'insurance',
    vehicleId: 'v1',
    expiresOn: '2090-01-01',
    fileId: 'f1',
  })
})

it('says so when the upload fails, and sends nothing for checking', async () => {
  stubCloudinary(false)
  const calls = answerApi({ ...base(), ...upload('vehicle_registration') })
  open('v1')
  await userEvent.upload(await screen.findByLabelText('Registration (RC) file'), photo)
  expect(await screen.findByText('Could not upload the file. Please try again.')).toBeInTheDocument()
  expect(calls.some(({ method, url }) => method === 'POST' && url === '/driver/goods/documents')).toBe(false)
})

it('shows the exact reason when the API refuses a paper', async () => {
  stubCloudinary(true)
  const message = 'This document has expired'
  answerApi({
    ...base(),
    ...upload('permit'),
    'POST /driver/goods/documents': {
      status: 400,
      data: { message: 'Validation failed', errors: [{ path: 'expiresOn', message }] },
    },
  })
  open('v1')
  await userEvent.upload(await screen.findByLabelText('Goods permit file'), photo)
  expect(await screen.findByText(message)).toBeInTheDocument()
})

it('shows a refused paper with its reason', async () => {
  answerApi(base([VEHICLE], [{ ...DOCUMENTS[1]!, status: 'rejected', rejectionReason: 'Too dark to read' }]))
  open('v1')
  expect(await screen.findByText('Too dark to read')).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Replace Registration (RC)' })).toBeInTheDocument()
})

it('keeps a vehicle whose type is no longer offered', async () => {
  answerApi(base([{ ...VEHICLE, category: 'old-type' }]))
  open('v1')
  expect(await screen.findByLabelText('Vehicle type')).toHaveValue('old-type')
})

it('deletes only after asking, and explains a refusal', async () => {
  const calls = answerApi({
    ...base(),
    'DELETE /driver/goods/vehicles/v1': { status: 409, data: { message: 'A current job uses this vehicle.' } },
  })
  open('v1')
  const user = userEvent.setup()
  await user.click(await screen.findByRole('button', { name: 'Delete vehicle' }))
  expect(calls.some(({ method }) => method === 'DELETE')).toBe(false)
  await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Delete vehicle' }))
  expect(await screen.findByText('A current job uses this vehicle.')).toBeInTheDocument()
  await waitFor(() => expect(screen.getByText('Vehicle papers')).toBeInTheDocument())
})
