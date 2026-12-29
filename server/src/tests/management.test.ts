import assert from 'node:assert/strict'
import { before, test } from 'node:test'
import request from 'supertest'
import {
  app,
  bookingInput,
  createAdmin,
  dayFromNow,
  nextIp,
  PASSWORD,
  rideInput,
  signUp,
  useDatabase,
  VEHICLE,
  verifiedDriver,
  type Actor,
} from './helpers.js'

const { RideModel } = await import('../models/Ride.js')

useDatabase()

let admin: Actor
let driver: Actor
let vehicleId: string
let day = 1

before(async () => {
  admin = await createAdmin()
  ;({ driver, vehicleId } = await verifiedDriver(admin, 'Anil Driver'))
})

async function publish(changes: object = {}) {
  const input = rideInput(vehicleId, { date: dayFromNow(++day), ...changes })
  const { body } = await driver.send('post', '/api/driver/rides', input).expect(201)
  return { id: body.id as string, input }
}

const book = async (passenger: Actor, rideId: string, seats = 1) =>
  (await passenger.send('post', '/api/bookings', bookingInput(rideId, seats)).expect(201)).body
    .id as string
const titles = async (who: Actor) =>
  ((await who.get('/api/notifications').expect(200)).body as { title: string }[]).map(
    ({ title }) => title,
  )

test('a ride can be edited freely until someone asks for a seat', async () => {
  const { id, input } = await publish()
  const other = await publish()
  const path = `/api/driver/rides/${id}`
  const edited = await driver
    .send('put', path, { ...input, to: 'kochi', stops: [], departure: 600, farePerSeat: 250 })
    .expect(200)
  assert.deepEqual(
    [edited.body.to, edited.body.departure, edited.body.farePerSeat, edited.body.distanceKm],
    ['kochi', 600, 250, 130],
  )
  await driver.send('put', path, { ...input, date: other.input.date }).expect(409)
  await driver.send('put', path, { ...input, date: dayFromNow(-1) }).expect(400)
  await driver.send('put', path, { ...input, totalSeats: 5 }).expect(400)
  const stranger = await verifiedDriver(admin)
  await stranger.driver.send('put', path, input).expect(404)

  await driver.send('put', path, input).expect(200)
  const passenger = await signUp('passenger')
  const code = await book(passenger, id, 2)
  await driver.send('post', `/api/driver/requests/${code}/accept`).expect(200)
  await driver.send('put', path, { ...input, farePerSeat: 200 }).expect(409)
  await driver.send('put', path, { ...input, departure: 600 }).expect(409)
  await driver.send('put', path, { ...input, offeredSeats: 1 }).expect(409)
  const allowed = await driver
    .send('put', path, { ...input, offeredSeats: 4, instructions: 'Blue gate' })
    .expect(200)
  assert.deepEqual([allowed.body.availableSeats, allowed.body.instructions], [2, 'Blue gate'])
  assert.equal((await titles(passenger))[0], 'New instructions from your driver')

  await driver.send('post', `${path}/cancel`).expect(200)
  await driver.send('put', path, input).expect(409)
})

test('a booking is refused when the ride changed after the passenger saw it', async () => {
  const { id, input } = await publish()
  const { body: seen } = await request(app).get(`/api/rides/${id}`).expect(200)
  await driver.send('put', `/api/driver/rides/${id}`, { ...input, farePerSeat: 300 }).expect(200)
  const passenger = await signUp('passenger')
  const send = (farePerSeat: number) =>
    passenger.send('post', '/api/bookings', { ...bookingInput(id), farePerSeat })
  await send(seen.farePerSeat as number).expect(409)
  await send(300).expect(201)
})

test('editing and booking at once never leaves a passenger with an unseen fare', async () => {
  const { id, input } = await publish()
  const passenger = await signUp('passenger')
  const [edit, booking] = await Promise.all([
    driver.send('put', `/api/driver/rides/${id}`, { ...input, farePerSeat: 400 }),
    passenger.send('post', '/api/bookings', { ...bookingInput(id), farePerSeat: 180 }),
  ])
  assert.deepEqual([edit.status, booking.status].sort(), edit.status === 200 ? [200, 409] : [201, 409])
})

test('search filters by fare and vehicle type', async () => {
  const { input } = await publish()
  const search = async (filter: object) => {
    const query = { from: input.from, to: input.to, date: input.date, ...filter }
    return ((await request(app).get('/api/rides/search').query(query).expect(200)).body as []).length
  }
  assert.equal(await search({ maxFare: 180, vehicleType: 'Sedan' }), 1)
  assert.equal(await search({ maxFare: 179 }), 0)
  assert.equal(await search({ vehicleType: 'Van' }), 0)
})

test('a driver can give up an accepted booking until the ride starts', async () => {
  const { id } = await publish()
  const passenger = await signUp('passenger')
  const code = await book(passenger, id, 2)
  const path = `/api/driver/requests/${code}`
  await driver.send('post', `${path}/cancel`).expect(409)
  await driver.send('post', `${path}/accept`).expect(200)
  const results = await Promise.all([1, 2].map(() => driver.send('post', `${path}/cancel`)))
  assert.deepEqual(results.map(({ status }) => status).sort(), [200, 409])
  assert.equal((await RideModel.findById(id))!.bookedSeats, 0)
  const { body } = await passenger.get(`/api/bookings/${code}`).expect(200)
  assert.deepEqual([body.status, body.cancelledBy], ['cancelled', 'driver'])
  assert.equal((await titles(passenger))[0], 'Your driver cancelled your booking')
})

test('passengers hear when their ride starts', async () => {
  const { id } = await publish()
  const passenger = await signUp('passenger')
  const code = await book(passenger, id)
  await driver.send('post', `/api/driver/requests/${code}/accept`).expect(200)
  await RideModel.updateOne({ _id: id }, { departureAt: new Date() })
  await driver.send('post', `/api/driver/rides/${id}/start`).expect(200)
  assert.equal((await titles(passenger))[0], 'Your ride has started')
  const { body } = await passenger.get(`/api/bookings/${code}`).expect(200)
  assert.deepEqual([body.status, body.rideStatus], ['confirmed', 'active'])
  await driver.send('post', `${'/api/driver/requests/'}${code}/cancel`).expect(409)
  await driver.send('post', `/api/driver/rides/${id}/complete`).expect(200)
})

test('a vehicle can be deleted once no open ride uses it', async () => {
  const own = await verifiedDriver(admin)
  const path = `/api/driver/vehicles/${own.vehicleId}`
  await driver.send('delete', path).expect(404)
  const ride = await own.driver
    .send('post', '/api/driver/rides', rideInput(own.vehicleId))
    .expect(201)
  await own.driver.send('delete', path).expect(409)
  await own.driver.send('post', `/api/driver/rides/${ride.body.id as string}/cancel`).expect(200)
  await own.driver.send('delete', path).expect(204)
  assert.deepEqual((await own.driver.get('/api/driver/vehicles').expect(200)).body, [])
  const { body } = await own.driver.get('/api/driver/rides').expect(200)
  assert.equal(body[0].vehicle.registration, 'KL 53 M 4182')
})

test('deleting a vehicle and publishing with it at once cannot both work', async () => {
  const own = await verifiedDriver(admin)
  const [removed, published] = await Promise.all([
    own.driver.send('delete', `/api/driver/vehicles/${own.vehicleId}`),
    own.driver.send('post', '/api/driver/rides', rideInput(own.vehicleId)),
  ])
  assert.ok(
    (removed.status === 204 && published.status === 404) ||
      (removed.status === 409 && published.status === 201),
    `${removed.status} and ${published.status}`,
  )
})

test('changing the password needs the old one and signs other devices out', async () => {
  const person = await signUp('passenger')
  const login = (password: string) =>
    request(app)
      .post('/api/auth/login')
      .set('X-Forwarded-For', nextIp())
      .send({ identifier: person.account.phone, password })
  const cookieOf = (res: request.Response) =>
    (res.headers['set-cookie'] as unknown as string[])[0]!.split(';')[0]!
  const [mine, other] = [cookieOf(await login(PASSWORD)), cookieOf(await login(PASSWORD))]
  const change = (body: object) =>
    person.send('post', '/api/auth/password', body).set('Cookie', mine)
  const newPassword = 'a completely new one'

  const wrong = await change({ currentPassword: 'wrong', newPassword }).expect(403)
  assert.equal(wrong.body.errors[0].path, 'currentPassword')
  await change({ currentPassword: PASSWORD, newPassword: 'short' }).expect(400)
  await change({ currentPassword: PASSWORD, newPassword: PASSWORD }).expect(400)
  await request(app).post('/api/auth/password').send({}).expect(401)
  await change({ currentPassword: PASSWORD, newPassword }).expect(204)

  await request(app).post('/api/auth/refresh').set('Cookie', mine).expect(200)
  await request(app).post('/api/auth/refresh').set('Cookie', other).expect(401)
  await login(PASSWORD).expect(401)
  await login(newPassword).expect(200)
})

test('admin pages are closed to everyone else', async () => {
  const passenger = await signUp('passenger')
  for (const path of ['stats', 'audit', 'users', 'drivers', 'rides', 'bookings']) {
    await request(app).get(`/api/admin/${path}`).expect(401)
    await passenger.get(`/api/admin/${path}`).expect(403)
    await driver.get(`/api/admin/${path}`).expect(403)
    await admin.get(`/api/admin/${path}`).expect(200)
  }
  const { id } = await publish()
  await driver.send('post', `/api/admin/rides/${id}/cancel`, { reason: 'No thanks' }).expect(403)
})

test('an admin can find people without seeing their full contact details in the list', async () => {
  const person = await signUp('passenger', 'Zubaida (Test) K')
  const find = async (query: object) =>
    (await admin.get('/api/admin/users').query(query).expect(200)).body as {
      items: { id: string; phone: string; email?: string }[]
      total: number
    }
  for (const search of ['zubaida (', person.account.phone]) {
    const { items } = await find({ search })
    assert.deepEqual(items.map(({ id }) => id), [person.id])
    assert.ok(!items[0]!.phone.includes(person.account.phone.slice(0, 5)))
    assert.equal(items[0]!.email, undefined)
  }
  assert.equal((await find({ search: '.*' })).total, 0)
  assert.equal((await find({ search: 'Zubaida', role: 'driver' })).total, 0)

  const { body } = await admin.get(`/api/admin/users/${person.id}`).expect(200)
  assert.equal(body.email, person.account.email)
  assert.equal(body.passwordHash, undefined)
})

test('suspending someone is recorded and ends their access', async () => {
  const person = await signUp('passenger', 'Suspended Person')
  const path = `/api/admin/users/${person.id}/status`
  await admin.send('patch', path, { status: 'suspended', reason: 'Repeated abuse' }).expect(200)
  await person.get('/api/users/me').expect(403)
  const { items } = (await admin.get('/api/admin/users').query({ status: 'suspended' })).body as {
    items: { id: string }[]
  }
  assert.ok(items.some(({ id }) => id === person.id))
  await admin.send('patch', path, { status: 'active' }).expect(200)
  await person.get('/api/users/me').expect(200)
  await admin.send('patch', `/api/admin/users/${admin.id}/status`, { status: 'suspended' }).expect(409)

  const { body } = await admin.get('/api/admin/audit').expect(200)
  const own = (body.items as { targetId: string; action: string; reason?: string }[]).filter(
    ({ targetId }) => targetId === person.id,
  )
  assert.deepEqual(own.map(({ action, reason }) => [action, reason]), [
    ['user.reactivated', undefined],
    ['user.suspended', 'Repeated abuse'],
  ])
})

test('an admin can look into a ride and cancel it, even on the road', async () => {
  const { id, input } = await publish()
  const passenger = await signUp('passenger', 'Meera Rider')
  const code = await book(passenger, id)
  await driver.send('post', `/api/driver/requests/${code}/accept`).expect(200)
  await RideModel.updateOne({ _id: id }, { departureAt: new Date() })
  await driver.send('post', `/api/driver/rides/${id}/start`).expect(200)

  const { body: details } = await admin.get(`/api/admin/rides/${id}`).expect(200)
  assert.equal(details.driver.name, 'Anil Driver')
  assert.deepEqual([details.bookings[0].id, details.bookings[0].passenger.name], [code, 'Meera Rider'])
  assert.ok(!JSON.stringify(details).includes(passenger.account.phone))
  const search = await admin.get('/api/admin/bookings').query({ search: code.toLowerCase() }).expect(200)
  assert.equal(search.body.total, 1)
  const rides = await admin.get('/api/admin/rides').query({ status: 'active', search: 'anil' }).expect(200)
  assert.equal(rides.body.total, 1)

  await admin.send('post', `/api/admin/rides/${id}/cancel`).expect(400)
  const reason = 'Reported as unsafe'
  const { body } = await admin.send('post', `/api/admin/rides/${id}/cancel`, { reason }).expect(200)
  assert.deepEqual([body.status, body.bookings[0].status, body.bookings[0].cancelledBy], ['cancelled', 'cancelled', 'admin'])
  await admin.send('post', `/api/admin/rides/${id}/cancel`, { reason }).expect(409)
  assert.equal((await titles(driver))[0], 'SeatGo cancelled your ride')
  assert.equal((await titles(passenger))[0], 'Booking cancelled')
  // The driver is free to start another ride.
  const next = await publish({ from: input.from })
  await RideModel.updateOne({ _id: next.id }, { departureAt: new Date() })
  await driver.send('post', `/api/driver/rides/${next.id}/start`).expect(200)
  await driver.send('post', `/api/driver/rides/${next.id}/complete`).expect(200)
})

test('counts people, rides and bookings', async () => {
  const before = (await admin.get('/api/admin/stats').expect(200)).body
  const passenger = await signUp('passenger')
  await signUp('driver')
  const { id } = await publish()
  await book(passenger, id)
  const { body } = await admin.get('/api/admin/stats').expect(200)
  assert.equal(body.users.passengers, before.users.passengers + 1)
  assert.equal(body.users.drivers, before.users.drivers + 1)
  assert.equal(body.rides.scheduled, before.rides.scheduled + 1)
  assert.equal(body.bookings.requested, before.bookings.requested + 1)
})

test('document decisions reach the driver, and admins hear about new requests', async () => {
  const applicant = await signUp('driver', 'New Applicant')
  const vehicle = await applicant.send('post', '/api/driver/vehicles', VEHICLE).expect(201)
  const { body } = await applicant
    .send('post', '/api/driver/documents', {
      kind: 'vehicle_registration',
      vehicleId: vehicle.body.id as string,
      fileUrl: 'https://files.example.com/a',
    })
    .expect(201)
  const path = `/api/admin/documents/${body.id as string}`
  const answers = await Promise.all(
    [1, 2].map(() => admin.send('patch', path, { status: 'rejected', reason: 'Too blurred' })),
  )
  assert.deepEqual(answers.map(({ status }) => status).sort(), [200, 409])
  const { body: list } = await applicant.get('/api/notifications').expect(200)
  assert.deepEqual(list.map((item: { body: string }) => item.body), ['Too blurred'])
  const { body: documents } = await applicant.get('/api/driver/documents').expect(200)
  assert.equal(documents[0].rejectionReason, 'Too blurred')
  assert.equal(typeof documents[0].reviewedAt, 'number')
  assert.ok((await titles(admin)).includes('Driver waiting for verification'))
})
