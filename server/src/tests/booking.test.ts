import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import type { AddressInfo } from 'node:net'
import { before, test } from 'node:test'
import request from 'supertest'
import {
  app,
  bookingInput,
  createAdmin,
  dayFromNow,
  rideInput,
  signUp,
  useDatabase,
  verifiedDriver,
  type Actor,
} from './helpers.js'

const { RideModel } = await import('../models/Ride.js')
const { createSocketServer } = await import('../sockets/index.js')

useDatabase()

let admin: Actor
let driver: Actor
let vehicleId: string
let day = 1

before(async () => {
  admin = await createAdmin()
  ;({ driver, vehicleId } = await verifiedDriver(admin, 'Anil Driver'))
})

/** Publishes a ride on its own day, so rides never overlap. */
async function publish(changes: object = {}) {
  const date = dayFromNow(++day)
  const input = rideInput(vehicleId, { date, ...changes })
  const { body } = await driver.send('post', '/api/driver/rides', input).expect(201)
  return { id: body.id as string, date }
}

const search = (query: object) => request(app).get('/api/rides/search').query(query)
const book = async (passenger: Actor, rideId: string, seats = 1) =>
  (await passenger.send('post', '/api/bookings', bookingInput(rideId, seats)).expect(201)).body
    .id as string
const seatsLeft = async (id: string) =>
  (await request(app).get(`/api/rides/${id}`).expect(200)).body.seatsAvailable as number

test('finds rides by place, by location and by free seats', async () => {
  const { id, date } = await publish()
  const query = { from: 'perinthalmanna', to: 'kozhikode', date }
  const { body } = await search({ ...query, passengers: 3 }).expect(200)
  assert.equal(body[0].id, id)
  assert.equal(body[0].baseFare + body[0].distanceFare, 180)
  assert.equal(body[0].driver.name, 'Anil Driver')
  assert.equal(body[0].driver.phone, undefined)
  assert.equal(body[0].driver.vehicle.plate, 'KL 53 M 4182')

  assert.equal((await search({ ...query, passengers: 4 })).body.length, 0)
  assert.equal((await search({ ...query, date: dayFromNow(29) })).body.length, 0)

  const near = { to: 'kozhikode', date, lat: 10.98, lng: 76.2 }
  assert.equal((await search(near).expect(200)).body.length, 1)
  assert.equal((await search({ ...near, lat: 9.93, lng: 76.26 })).body.length, 0)
  await search({ to: 'kozhikode', date }).expect(400)
  await search({ ...query, to: 'perinthalmanna' }).expect(400)
})

test('takes a booking from request to review', async () => {
  const { id } = await publish()
  const passenger = await signUp('passenger', 'Meera')
  const code = await book(passenger, id, 2)

  // Seats are taken when the driver accepts. Until then the phone number stays hidden.
  assert.equal(await seatsLeft(id), 3)
  const find = async () =>
    ((await driver.get('/api/driver/requests').expect(200)).body as { id: string }[]).find(
      (item) => item.id === code,
    ) as unknown as { status: string; passenger: { phone: string } }
  assert.deepEqual([(await find()).status, (await find()).passenger.phone], ['pending', ''])

  const accepted = await driver.send('post', `/api/driver/requests/${code}/accept`).expect(200)
  assert.equal(accepted.body.status, 'accepted')
  assert.match(accepted.body.passenger.phone as string, /^\+91 90000 \d{5}$/)
  assert.equal(accepted.body.ride.earnings, 360)
  assert.equal(await seatsLeft(id), 1)
  await driver.send('post', `/api/driver/requests/${code}/accept`).expect(409)
  await passenger.send('post', `/api/bookings/${code}/review`, { rating: 5 }).expect(409)

  await driver.send('post', `/api/driver/rides/${id}/start`).expect(409)
  await RideModel.updateOne({ _id: id }, { departureAt: new Date() })
  await driver.send('post', `/api/driver/rides/${id}/start`).expect(200)
  await passenger.send('post', `/api/bookings/${code}/cancel`).expect(409)
  await driver.send('post', `/api/driver/rides/${id}/complete`).expect(200)

  assert.equal((await passenger.get(`/api/bookings/${code}`)).body.status, 'completed')
  await passenger.send('post', `/api/bookings/${code}/review`, { rating: 4 }).expect(201)
  await passenger.send('post', `/api/bookings/${code}/review`, { rating: 1 }).expect(409)
  const { body: profile } = await driver.get('/api/driver/profile')
  assert.deepEqual([profile.rating, profile.ratingCount, profile.trips], [4, 1, 1])
  const reviews = await request(app).get(`/api/drivers/${driver.id}/reviews`).expect(200)
  assert.equal(reviews.body[0].passengerName, 'Meera')
})

test('simultaneous requests and answers never oversell a ride', async () => {
  const { id } = await publish()
  const passengers = await Promise.all([1, 2, 3, 4, 5].map(() => signUp('passenger')))
  const codes = await Promise.all(passengers.map((passenger) => book(passenger, id)))
  const answers = await Promise.all(
    codes.map((code) => driver.send('post', `/api/driver/requests/${code}/accept`)),
  )
  assert.deepEqual(answers.map(({ status }) => status).sort(), [200, 200, 200, 409, 409])
  assert.equal((await RideModel.findById(id))!.bookedSeats, 3)
})

test('one passenger cannot book the same ride twice at once', async () => {
  const { id } = await publish()
  const passenger = await signUp('passenger')
  const results = await Promise.all(
    [1, 2, 3].map(() => passenger.send('post', '/api/bookings', bookingInput(id))),
  )
  assert.deepEqual(results.map(({ status }) => status).sort(), [201, 409, 409])
})

test('cancelling and accepting at once keeps the seat count right', async () => {
  const { id } = await publish()
  const passenger = await signUp('passenger')
  const code = await book(passenger, id, 2)
  await Promise.all([
    passenger.send('post', `/api/bookings/${code}/cancel`).expect(200),
    driver.send('post', `/api/driver/requests/${code}/accept`),
  ])
  assert.equal(await seatsLeft(id), 3)
  // The place can be booked again after a cancellation.
  await book(passenger, id)
})

test('refuses bookings that break the rules', async () => {
  const { id } = await publish()
  const passenger = await signUp('passenger')
  const send = (body: object, who = passenger) => who.send('post', '/api/bookings', body)
  await send(bookingInput(id), driver).expect(403)
  await send(bookingInput(id, 4)).expect(409)
  await send({ ...bookingInput(id), pickup: 'Somewhere else' }).expect(400)
  await request(app).post('/api/bookings').send(bookingInput(id)).expect(401)
})

test('keeps bookings and rides private to their owners', async () => {
  const { id } = await publish()
  const [passenger, stranger] = [await signUp('passenger'), await signUp('driver')]
  const code = await book(passenger, id)
  await stranger.get(`/api/bookings/${code}`).expect(404)
  await stranger.send('post', `/api/bookings/${code}/cancel`).expect(404)
  await stranger.send('post', `/api/driver/requests/${code}/accept`).expect(404)
  await stranger.get(`/api/driver/rides/${id}`).expect(404)
  await stranger.send('post', `/api/driver/rides/${id}/cancel`).expect(404)
})

test('rejecting a request or cancelling a ride tells the passenger', async () => {
  const { id } = await publish()
  const [first, second] = [await signUp('passenger'), await signUp('passenger')]
  const [rejected, confirmed] = [await book(first, id), await book(second, id)]
  await driver.send('post', `/api/driver/requests/${rejected}/reject`).expect(200)
  await driver.send('post', `/api/driver/requests/${confirmed}/accept`).expect(200)
  const cancelled = await driver.send('post', `/api/driver/rides/${id}/cancel`).expect(200)
  assert.deepEqual([cancelled.body.status, cancelled.body.bookedSeats], ['cancelled', 0])
  await request(app).get(`/api/rides/${id}`).expect(404)

  for (const [passenger, code] of [
    [first, rejected],
    [second, confirmed],
  ] as const) {
    const { body } = await passenger.get(`/api/bookings/${code}`).expect(200)
    assert.deepEqual([body.status, body.cancelledBy], ['cancelled', 'driver'])
  }
  assert.equal((await first.get('/api/notifications')).body.length, 1)
  assert.equal((await second.get('/api/notifications')).body.length, 2)
})

test('sockets need a token and receive only their own notifications', async () => {
  const server = createServer(app)
  const io = createSocketServer(server)
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve))
  const { port } = server.address() as AddressInfo

  const open = (token?: string) => {
    const socket = new WebSocket(`ws://127.0.0.1:${port}/socket.io/?EIO=4&transport=websocket`)
    const messages: string[] = []
    socket.addEventListener('message', ({ data }) => {
      const text = String(data)
      messages.push(text)
      // Engine.IO "open", answered with a Socket.IO connect packet.
      if (text.startsWith('0')) socket.send(`40${JSON.stringify({ token })}`)
    })
    const waitFor = async (prefix: string) => {
      for (let i = 0; i < 100; i++) {
        if (messages.some((text) => text.startsWith(prefix))) return
        await new Promise((resolve) => setTimeout(resolve, 50))
      }
      assert.fail(`No "${prefix}" message. Received: ${messages.join(' ')}`)
    }
    return { socket, messages, waitFor }
  }

  const passenger = await signUp('passenger')
  const { id } = await publish()
  const [guest, driverSocket, passengerSocket] = [
    open(),
    open(driver.token),
    open(passenger.token),
  ]
  try {
    await guest.waitFor('44')
    await Promise.all([driverSocket.waitFor('40'), passengerSocket.waitFor('40')])
    await book(passenger, id)
    await driverSocket.waitFor('42["notification"')
    assert.ok(!passengerSocket.messages.some((text) => text.startsWith('42')))

    await admin
      .send('patch', `/api/admin/users/${passenger.id}/status`, { status: 'suspended' })
      .expect(200)
    await new Promise((resolve) => setTimeout(resolve, 200))
    assert.equal(passengerSocket.socket.readyState, WebSocket.CLOSED)
  } finally {
    for (const { socket } of [guest, driverSocket, passengerSocket]) socket.close()
    await io.close()
  }
})
