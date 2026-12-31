import requirements from '../../../SEATGO_ASSISTANCE_RENTAL_API_REQUIREMENTS.md?raw'
import { expect, it, vi, beforeEach } from 'vitest'
import { hasSample } from '@/dev/samples'
import { adminApi, customerApi, providerApi } from '@/services/assistance.api'
import { buildPath, callEndpoint } from '@/services/contract'
import { operatorApi, rentalAdminApi, renterApi } from '@/services/rental.api'
import { answerApi } from '@/test/render'

const ALL = [customerApi, providerApi, adminApi, renterApi, operatorApi, rentalAdminApi].flatMap((api) => Object.values(api))
/** Links to private files have no sample, because there is no file to open. */
const NO_SAMPLE = /\/(files\/:id|download)$/

beforeEach(() => {
  vi.stubEnv('VITE_ASSISTANCE_API', '')
  vi.stubEnv('VITE_RENTAL_API', '')
  vi.stubEnv('VITE_SERVICE_SAMPLES', '')
})

it('sends nothing while the API of a service does not exist', async () => {
  const calls = answerApi({})
  await expect(callEndpoint(customerApi.services)).rejects.toMatchObject({ status: 501 })
  await expect(callEndpoint(renterApi.categories)).rejects.toThrow('not open yet')
  expect(calls).toHaveLength(0)
})

it('turns each service on by itself', async () => {
  vi.stubEnv('VITE_ASSISTANCE_API', 'on')
  const calls = answerApi({ 'GET /assistance/requests/SA%2F1': { data: { id: 'SA/1' } } })
  await expect(callEndpoint(customerApi.request, { code: 'SA/1' })).resolves.toEqual({ id: 'SA/1' })
  await expect(callEndpoint(renterApi.categories)).rejects.toMatchObject({ status: 501 })
  expect(calls).toHaveLength(1)
})

it('prefers the real API to sample data', async () => {
  vi.stubEnv('VITE_SERVICE_SAMPLES', 'on')
  vi.stubEnv('VITE_RENTAL_API', 'on')
  answerApi({ 'GET /rentals/categories': { data: [] } })
  await expect(callEndpoint(renterApi.categories)).resolves.toEqual([])
})

it('refuses a path with a missing part', () => {
  expect(buildPath('/a/:id/b/:code', { id: '1', code: 'x y' })).toBe('/a/1/b/x%20y')
  expect(() => buildPath('/a/:id')).toThrow('Missing "id"')
})

it('names every operation once and has a sample for everything a screen loads', () => {
  const keys = ALL.map(({ method, path }) => `${method} ${path}`)
  expect(new Set(keys).size).toBe(keys.length)
  const missing = ALL.filter((endpoint) => endpoint.method === 'GET' && !NO_SAMPLE.test(endpoint.path) && !hasSample(endpoint))
  expect(missing.map(({ path }) => path)).toEqual([])
})

it('has every operation in the requirements document', () => {
  const missing = ALL.filter(({ method, path }) => !requirements.includes(`| ${method} | \`${path}\` |`))
  expect(missing.map(({ method, path }) => `${method} ${path}`)).toEqual([])
})
