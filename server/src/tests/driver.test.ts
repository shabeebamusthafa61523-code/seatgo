import assert from 'node:assert/strict'
import { before, test } from 'node:test'
import {
  createAdmin,
  dayFromNow,
  LICENCE,
  rideInput,
  signUp,
  useDatabase,
  VEHICLE,
  verifiedDriver,
  type Actor,
} from './helpers.js'

useDatabase()

let admin: Actor
before(async () => {
  admin = await createAdmin()
})

test('updates a passenger profile and refuses taken contact details', async () => {
  const [passenger, other] = [await signUp('passenger'), await signUp('passenger')]
  const res = await passenger
    .send('patch', '/api/users/me/passenger', {
      language: 'ml',
      savedLocations: [{ label: 'Home', placeId: 'manjeri' }],
    })
    .expect(200)
  assert.equal(res.body.savedLocations[0].placeId, 'manjeri')
  assert.deepEqual(res.body.settings, { rideUpdates: true, tips: true })

  const { body } = await passenger.send('patch', '/api/users/me', { name: 'New Name' }).expect(200)
  assert.equal(body.name, 'New Name')
  await passenger.send('patch', '/api/users/me', { email: other.account.email }).expect(409)
})

test('a passenger can become an unverified driver once', async () => {
  const passenger = await signUp('passenger')
  const { body } = await passenger.send('post', '/api/users/me/driver').expect(201)
  assert.equal(body.verificationStatus, 'unverified')
  assert.equal(body.licence, null)
  await passenger.send('post', '/api/users/me/driver').expect(409)
})

test('verification needs documents, a request and an admin', async () => {
  const driver = await signUp('driver')
  const verify = () =>
    admin.send('patch', `/api/admin/drivers/${driver.id}/verification`, { status: 'verified' })

  await driver.send('post', '/api/driver/verification').expect(409)
  await verify().expect(409)
  await driver.send('patch', '/api/driver/profile', { verificationStatus: 'verified' }).expect(200)

  await driver.send('patch', '/api/driver/profile', { licence: LICENCE() }).expect(200)
  const vehicle = await driver.send('post', '/api/driver/vehicles', VEHICLE).expect(201)
  const vehicleId = vehicle.body.id as string
  assert.equal(vehicle.body.registration, 'KL 53 M 4182')
  assert.equal(vehicle.body.isApproved, false)

  const documents: string[] = []
  for (const input of [{ kind: 'driving_licence' }, { kind: 'vehicle_registration', vehicleId }]) {
    const res = await driver
      .send('post', '/api/driver/documents', { ...input, fileUrl: 'https://files.example.com/a' })
      .expect(201)
    documents.push(res.body.id as string)
  }
  const pending = await driver.send('post', '/api/driver/verification').expect(200)
  assert.equal(pending.body.verificationStatus, 'pending')
  const queue = await admin.get('/api/admin/drivers').expect(200)
  assert.equal(queue.body.total, 1)

  // Documents are still waiting for approval.
  await verify().expect(409)
  await driver.send('post', '/api/driver/rides', rideInput(vehicleId)).expect(403)
  for (const id of documents) {
    await admin.send('patch', `/api/admin/documents/${id}`, { status: 'approved' }).expect(200)
  }
  await driver.send('post', '/api/driver/rides', rideInput(vehicleId)).expect(403)
  await verify().expect(200)
  await driver.send('post', '/api/driver/rides', rideInput(vehicleId)).expect(201)

  // A new licence or number plate has to be checked again.
  const changed = await driver
    .send('patch', '/api/driver/profile', { licence: LICENCE() })
    .expect(200)
  assert.equal(changed.body.verificationStatus, 'unverified')
  const replated = await driver
    .send('put', `/api/driver/vehicles/${vehicleId}`, { ...VEHICLE, registration: 'KL 10 A 1' })
    .expect(200)
  assert.equal(replated.body.isApproved, false)
})

test('an admin can reject a driver with a reason', async () => {
  const driver = await signUp('driver')
  const path = `/api/admin/drivers/${driver.id}/verification`
  await admin.send('patch', path, { status: 'rejected' }).expect(400)
  const res = await admin.send('patch', path, { status: 'rejected', reason: 'No papers' }).expect(200)
  assert.equal(res.body.verificationNote, 'No papers')
  const notifications = await driver.get('/api/notifications').expect(200)
  assert.equal(notifications.body.length, 1)
  const ids = [notifications.body[0].id as string]
  await driver.send('post', '/api/notifications/read', { ids }).expect(204)
  assert.equal((await driver.get('/api/notifications')).body[0].read, true)
})

test('checks vehicles and keeps them private to their driver', async () => {
  const [driver, other] = [await signUp('driver'), await signUp('driver')]
  await driver.send('post', '/api/driver/vehicles', { ...VEHICLE, capacity: 5 }).expect(400)
  const { body } = await driver.send('post', '/api/driver/vehicles', VEHICLE).expect(201)
  await driver.send('post', '/api/driver/vehicles', VEHICLE).expect(409)
  await other.send('put', `/api/driver/vehicles/${body.id as string}`, VEHICLE).expect(404)
  await driver.send('put', '/api/driver/vehicles/nonsense', VEHICLE).expect(400)
})

test('publishes rides in the shape the client uses', async () => {
  const { driver, vehicleId } = await verifiedDriver(admin)
  const { body } = await driver.send('post', '/api/driver/rides', rideInput(vehicleId)).expect(201)
  assert.equal(body.date, dayFromNow(2))
  assert.equal(body.departure, 540)
  assert.equal(body.distanceKm, 24 + 49)
  assert.equal(body.durationMin, 40 + 85)
  assert.equal(body.availableSeats, 3)
  assert.equal(body.status, 'scheduled')

  const publish = (changes: object) =>
    driver.send('post', '/api/driver/rides', rideInput(vehicleId, changes))
  await publish({ departure: 600 }).expect(409)
  await publish({ date: dayFromNow(-1) }).expect(400)
  await publish({ date: dayFromNow(3), totalSeats: 5 }).expect(400)
  await publish({ date: dayFromNow(3), stops: ['kozhikode'] }).expect(400)
  await publish({ date: dayFromNow(3), farePerSeat: 9 }).expect(400)
  await driver
    .send('put', `/api/driver/vehicles/${vehicleId}`, { ...VEHICLE, capacity: 3 })
    .expect(409)
})

test('simultaneous publishes cannot overlap', async () => {
  const { driver, vehicleId } = await verifiedDriver(admin)
  const results = await Promise.all(
    [540, 550, 560].map((departure) =>
      driver.send('post', '/api/driver/rides', rideInput(vehicleId, { departure })),
    ),
  )
  assert.deepEqual(results.map(({ status }) => status).sort(), [201, 409, 409])
})
