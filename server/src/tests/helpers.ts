import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'
import { after, before } from 'node:test'
import request from 'supertest'
import type { Role } from '../models/User.js'

// Each test file gets its own database, and only ever on this computer.
const uri = new URL(process.env.MONGODB_URI ?? 'mongodb://missing')
assert.equal(uri.hostname, '127.0.0.1', 'Run the tests with "npm test"')
uri.pathname = `/test-${randomBytes(6).toString('hex')}`
process.env.MONGODB_URI = uri.href

// Loaded after the line above, because the settings are read on import.
const { app } = await import('../app.js')
const { connectDatabase, disconnectDatabase } = await import('../config/database.js')
const { UserModel } = await import('../models/User.js')
const { createAccessToken } = await import('../services/token.service.js')
const { addDays, toIsoDate } = await import('../utils/time.js')

export { app }

export function useDatabase(): void {
  before(connectDatabase)
  after(disconnectDatabase)
}

let counter = 0
/** Every caller gets its own address, so rate limits do not affect unrelated tests. */
export const nextIp = () => `10.0.${Math.floor(++counter / 250)}.${counter % 250}`

export const PASSWORD = 'correct horse battery'

export function newAccount(name = 'Test Person') {
  const number = String(++counter).padStart(5, '0')
  return { name, email: `person${number}@example.com`, phone: `90000${number}`, password: PASSWORD }
}

export interface Actor {
  id: string
  token: string
  account: ReturnType<typeof newAccount>
  get: (path: string) => request.Test
  send: (method: 'post' | 'patch' | 'put' | 'delete', path: string, body?: object) => request.Test
}

export async function signUp(role: 'passenger' | 'driver', name?: string): Promise<Actor> {
  const account = newAccount(name)
  const res = await request(app)
    .post(`/api/auth/register/${role}`)
    .set('X-Forwarded-For', nextIp())
    .send(account)
  assert.equal(res.status, 201, JSON.stringify(res.body))
  return actor((res.body as { user: { id: string } }).user.id, account)
}

function actor(id: string, account: Actor['account']): Actor {
  const token = createAccessToken(id)
  return {
    id,
    token,
    account,
    get: (path) => request(app).get(path).auth(token, { type: 'bearer' }),
    send: (method, path, body = {}) =>
      request(app)[method](path).auth(token, { type: 'bearer' }).send(body),
  }
}

export async function createAdmin(): Promise<Actor> {
  const admin = await signUp('passenger', 'Admin')
  const roles: Role[] = ['admin']
  await UserModel.updateOne({ _id: admin.id }, { roles })
  return admin
}

export const LICENCE = () => ({
  number: `KL10 2015${String(++counter).padStart(7, '0')}`,
  vehicleClass: 'LMV (Taxi)',
  expiresOn: '2040-01-01',
})

export const VEHICLE = {
  type: 'Sedan',
  model: 'Maruti Dzire',
  registration: 'kl-53-m-4182',
  colour: 'White',
  capacity: 4,
}

/** Takes a driver through the real verification steps. */
export async function verifiedDriver(admin: Actor, name?: string) {
  const driver = await signUp('driver', name)
  await driver.send('patch', '/api/driver/profile', { licence: LICENCE() }).expect(200)
  const { body: vehicle } = await driver.send('post', '/api/driver/vehicles', VEHICLE).expect(201)
  const vehicleId = (vehicle as { id: string }).id

  for (const input of [{ kind: 'driving_licence' }, { kind: 'vehicle_registration', vehicleId }]) {
    const { body } = await driver
      .send('post', '/api/driver/documents', { ...input, fileUrl: 'https://files.example.com/a' })
      .expect(201)
    await admin
      .send('patch', `/api/admin/documents/${(body as { id: string }).id}`, { status: 'approved' })
      .expect(200)
  }
  await driver.send('post', '/api/driver/verification').expect(200)
  await admin
    .send('patch', `/api/admin/drivers/${driver.id}/verification`, { status: 'verified' })
    .expect(200)
  return { driver, vehicleId }
}

export const dayFromNow = (days: number) => toIsoDate(addDays(new Date(), days))

export const rideInput = (vehicleId: string, changes: object = {}) => ({
  from: 'perinthalmanna',
  to: 'kozhikode',
  stops: ['manjeri'],
  date: dayFromNow(2),
  departure: 540,
  vehicleId,
  totalSeats: 4,
  offeredSeats: 3,
  farePerSeat: 180,
  luggage: 'small',
  instructions: '',
  ...changes,
})

export const bookingInput = (rideId: string, seats = 1) => ({
  rideId,
  seats,
  pickup: 'KSRTC Bus Stand',
  dropoff: 'Mavoor Road Bus Stand',
})
