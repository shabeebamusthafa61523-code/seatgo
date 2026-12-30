import assert from 'node:assert/strict'
import { before, it } from 'node:test'
import request from 'supertest'
import { GOODS_ACTORS, GOODS_STATUSES, GoodsBookingModel } from '../models/GoodsBooking.js'
import { GoodsProviderProfileModel } from '../models/GoodsProviderProfile.js'
import { canMove } from '../services/goodsStatus.js'
import {
  adminWithCategories,
  advance,
  book,
  fixedBooking,
  goodsBooking,
  storedFile,
  VEHICLE_FARE,
  verifiedProvider,
} from './goodsHelpers.js'
import { app, dayFromNow, signUp, useDatabase, type Actor } from './helpers.js'

useDatabase()

let admin: Actor
let customer: Actor
before(async () => {
  admin = await adminWithCategories()
  customer = await signUp('passenger', 'Asha Customer')
})

const create = (changes: object) => customer.send('post', '/api/goods/bookings', goodsBooking(changes))
const accept = ({ driver, vehicleId }: { driver: Actor; vehicleId: string }, code: string) =>
  driver.send('post', `/api/driver/goods/requests/${code}/accept`, { vehicleId })
const setStatus = (driver: Actor, code: string, status: string) =>
  driver.send('post', `/api/driver/goods/jobs/${code}/status`, { status })

it('goods transport needs a sign-in and the right role', async () => {
  await request(app).get('/api/goods/bookings').expect(401)
  await request(app).get('/api/driver/goods/jobs').expect(401)
  await request(app).get('/api/admin/goods/bookings').expect(401)
  await customer.get('/api/driver/goods/jobs').expect(403)
  await customer.get('/api/admin/goods/bookings').expect(403)
  await admin.get('/api/goods/bookings').expect(403)
})

it('books at once for quotes, with the account’s contact details', async () => {
  const { body } = await create({}).expect(201)
  assert.match(body.id, /^GT[A-Z0-9]{6}$/)
  assert.equal(body.status, 'quotation_pending')
  assert.equal(body.timing, 'immediate')
  assert.equal(body.contact.name, 'Asha Customer')
  assert.equal(body.price.kind, 'estimated')
  assert.equal(body.price.total, VEHICLE_FARE)
  assert.deepEqual(body.history.map(({ status }: { status: string }) => status), ['quotation_pending'])
})

it('books for later, with another contact and a pin', async () => {
  const date = dayFromNow(3)
  const { body } = await create({
    timing: { type: 'scheduled', date, time: 9 * 60 },
    contact: { name: 'Warehouse Desk', phone: '98765 43210' },
    pickup: { place: 'manjeri', address: 'Godown 4, Main Road', pin: { lat: 11.12, lng: 76.12 } },
  }).expect(201)
  assert.equal(body.pickupAt, Date.parse(`${date}T09:00:00+05:30`))
  assert.deepEqual(body.contact, { name: 'Warehouse Desk', phone: '+91 98765 43210' })
  assert.deepEqual(body.pickup.pin, { lat: 11.12, lng: 76.12 })
  assert.equal(body.pickup.district, 'malappuram')
})

it('takes places outside the listed towns, which need a quote', async () => {
  const input = {
    pickup: { locality: 'Kalpetta', district: 'wayanad', address: 'Opposite the town hall' },
    delivery: { locality: 'Coimbatore', address: '44 Mill Road, Tamil Nadu' },
  }
  const { body } = await create(input).expect(201)
  assert.deepEqual(body.price, { kind: 'quotation_required' })
  assert.equal(body.pickup.locality, 'Kalpetta')
  await create({ ...input, pricingMode: 'fixed', expectedTotal: 900 }).expect(409)
})

it('refuses invalid bookings and names the field', async () => {
  const goods = goodsBooking().goods
  const cases: [object, string][] = [
    [{ goods: { ...goods, weightKg: 0 } }, 'goods.weightKg'],
    [{ goods: { ...goods, type: 'livestock' } }, 'goods.type'],
    [{ goods: { ...goods, dimensions: { lengthCm: 10 } } }, 'goods.dimensions.widthCm'],
    [{ pickup: { place: 'kochi' } }, 'pickup.address'],
    [{ pickup: { locality: 'Kalpetta', address: 'Opposite the hall' } }, 'pickup.district'],
    [{ delivery: { address: 'Opposite the hall' } }, 'delivery.locality'],
    [{ timing: { type: 'scheduled', date: '2020-01-01', time: 60 } }, 'timing.time'],
    [{ timing: { type: 'scheduled', date: dayFromNow(200), time: 60 } }, 'timing.date'],
    [{ timing: { type: 'scheduled' } }, 'timing.date'],
    [{ contact: { name: 'Someone', phone: '123' } }, 'contact.phone'],
    [{ pricingMode: 'fixed' }, 'expectedTotal'],
    [{ loadingAssistance: undefined }, 'loadingAssistance'],
  ]
  for (const [changes, path] of cases) {
    const { body } = await create(changes).expect(400)
    const paths = body.errors.map((error: { path: string }) => error.path)
    assert.ok(paths.includes(path), `${path} not in ${paths}`)
  }
  await create({ vehicleCategory: 'spaceship' }).expect(409)
})

it('takes only the customer’s own goods photos, and keeps them private', async () => {
  const goods = goodsBooking().goods
  const stranger = await signUp('passenger')
  const theirs = await storedFile(stranger, 'goods_photo')
  await create({ goods: { ...goods, photoIds: [theirs] } }).expect(404)

  const photo = await storedFile(customer, 'goods_photo')
  const { body } = await create({ goods: { ...goods, photoIds: [photo] } }).expect(201)
  assert.deepEqual(body.goods.photoIds, [photo])
  assert.ok(!JSON.stringify(body).includes('cloudinary'))

  const link = await customer.get(`/api/goods/bookings/${body.id}/files/${photo}`).expect(200)
  assert.match(link.body.url, /expires_at=/)
  await stranger.get(`/api/goods/bookings/${body.id}/files/${photo}`).expect(404)
  await customer.get(`/api/goods/bookings/${body.id}/files/${theirs}`).expect(404)
  await customer.send('delete', `/api/uploads/${photo}`).expect(409)

  // Drivers who are offered the job can look at them. Others cannot.
  const { driver } = await verifiedProvider(admin)
  const { driver: far } = await verifiedProvider(admin, { areas: { operatingPlaces: ['kochi'] } })
  await driver.get(`/api/driver/goods/files/${body.id}/${photo}`).expect(200)
  await far.get(`/api/driver/goods/files/${body.id}/${photo}`).expect(404)
})

it('limits how often one account can book, without affecting others', async () => {
  const eager = await signUp('passenger')
  for (let i = 0; i < 60; i += 1) await eager.send('post', '/api/goods/bookings').expect(400)
  await eager.send('post', '/api/goods/bookings', goodsBooking()).expect(429)
  await create({}).expect(201)
})

it('customers see only their own bookings, page by page', async () => {
  const someone = await signUp('passenger')
  const stranger = await signUp('passenger')
  const codes = [await book(someone), await book(someone), await book(someone)]
  const { body } = await someone.get('/api/goods/bookings?limit=2&page=2').expect(200)
  assert.equal(body.total, 3)
  assert.deepEqual(body.items.map(({ id }: { id: string }) => id), [codes[0]])

  assert.equal((await stranger.get('/api/goods/bookings').expect(200)).body.total, 0)
  const path = `/api/goods/bookings/${codes[0]}`
  await stranger.get(path).expect(404)
  await stranger.get(`${path}/quotes`).expect(404)
  await stranger.send('post', `${path}/cancel`).expect(404)
  await stranger.send('post', `${path}/confirm-receipt`).expect(404)
  await stranger
    .send('post', `${path}/complaints`, { category: 'other', description: 'Not my booking at all' })
    .expect(404)
})

it('hides who and where from drivers until the job is theirs', async () => {
  const provider = await verifiedProvider(admin)
  const instructions = 'Ring 98765 43210 and use the back gate'
  const code = await book(customer, fixedBooking({ instructions }))
  const { body: offer } = await provider.driver.get(`/api/driver/goods/requests/${code}`).expect(200)
  const text = JSON.stringify(offer)
  for (const secret of ['Asha', 'back gate', '98765', 'Market Road', 'Beach Road', customer.account.phone.slice(-5)]) {
    assert.ok(!text.includes(secret), secret)
  }
  assert.equal(offer.price.kind, 'estimated')

  const { body: job } = await accept(provider, code).expect(200)
  assert.equal(job.customer.name, 'Asha Customer')
  assert.match(job.pickup.address, /Market Road/)
  assert.equal(job.instructions, instructions)
  assert.equal(job.price.kind, 'confirmed')
  assert.equal(job.price.source, 'fixed')
  assert.equal(job.price.total, VEHICLE_FARE)
  assert.deepEqual(
    job.history.map(({ status }: { status: string }) => status),
    ['requested', 'confirmed', 'driver_assigned'],
  )

  const { body: view } = await customer.get(`/api/goods/bookings/${code}`).expect(200)
  assert.equal(view.driver.id, provider.driver.id)
  assert.ok(view.driver.phone)
  assert.equal(view.vehicle.model, 'Tata Ace Gold')
})

it('only one of several drivers accepting together gets the job', async () => {
  const providers: Awaited<ReturnType<typeof verifiedProvider>>[] = []
  for (let i = 0; i < 4; i += 1) providers.push(await verifiedProvider(admin))
  for (let round = 0; round < 3; round += 1) {
    const code = await book(customer, fixedBooking())
    const answers = await Promise.all(providers.map((provider) => accept(provider, code)))
    assert.deepEqual(answers.map(({ status }) => status).sort(), [200, 409, 409, 409])
    const winner = providers[answers.findIndex(({ status }) => status === 200)]!
    const saved = await GoodsBookingModel.findOne({ code })
    assert.equal(saved?.driver?.toString(), winner.driver.id)
    assert.equal(saved?.statusHistory.length, 3)
  }
})

it('a cancellation and an acceptance at the same moment cannot both happen', async () => {
  const provider = await verifiedProvider(admin)
  for (let round = 0; round < 4; round += 1) {
    const code = await book(customer, fixedBooking())
    const [accepted] = await Promise.all([
      accept(provider, code),
      customer.send('post', `/api/goods/bookings/${code}/cancel`),
    ])
    const saved = (await GoodsBookingModel.findOne({ code }))!
    // Cancelling an accepted booking is allowed too, but never accepting a cancelled one.
    const order = saved.statusHistory.map(({ status }) => status)
    if (order.includes('cancelled')) assert.equal(order.at(-1), 'cancelled')
    assert.equal(accepted.status === 200, order.includes('confirmed'))
  }
})

it('drivers cannot accept a quote request, their own booking, or with an unfit vehicle', async () => {
  const provider = await verifiedProvider(admin)
  await accept(provider, await book(customer)).expect(409)
  await accept(provider, await book(provider.driver, fixedBooking())).expect(404)
  const code = await book(customer, fixedBooking())
  const other = await verifiedProvider(admin)
  await accept({ driver: provider.driver, vehicleId: other.vehicleId }, code).expect(404)
  await GoodsBookingModel.updateOne({ code }, { openUntil: new Date(Date.now() - 1000) })
  await accept(provider, code).expect(409)
  assert.equal((await customer.get(`/api/goods/bookings/${code}`)).body.isExpired, true)
})

it('a declined request disappears for that driver only', async () => {
  const [a, b] = [await verifiedProvider(admin), await verifiedProvider(admin)]
  const code = await book(customer, fixedBooking())
  await a.driver.send('post', `/api/driver/goods/requests/${code}/decline`).expect(204)
  const lists = async ({ driver }: { driver: Actor }) =>
    (await driver.get('/api/driver/goods/requests?limit=100').expect(200)).body.items.some(
      ({ id }: { id: string }) => id === code,
    )
  assert.deepEqual([await lists(a), await lists(b)], [false, true])
})

it('allows exactly the documented status changes', () => {
  const allowed = GOODS_STATUSES.flatMap((from) =>
    GOODS_STATUSES.flatMap((to) => {
      const actors = GOODS_ACTORS.filter((actor) => canMove(from, to, actor))
      return actors.length ? [`${from} > ${to}: ${actors.join(', ')}`] : []
    }),
  )
  assert.deepEqual(allowed, [
    'requested > confirmed: driver',
    'requested > cancelled: customer, admin',
    'quotation_pending > quotation_received: driver',
    'quotation_pending > cancelled: customer, admin',
    'quotation_received > quotation_pending: driver',
    'quotation_received > confirmed: customer',
    'quotation_received > cancelled: customer, admin',
    'confirmed > requested: driver',
    'confirmed > quotation_pending: driver',
    'confirmed > driver_assigned: driver',
    'confirmed > cancelled: customer, admin',
    'driver_assigned > requested: driver',
    'driver_assigned > quotation_pending: driver',
    'driver_assigned > driver_arrived: driver',
    'driver_assigned > cancelled: customer, admin',
    'driver_arrived > requested: driver',
    'driver_arrived > quotation_pending: driver',
    'driver_arrived > goods_picked_up: driver',
    'driver_arrived > cancelled: customer, admin',
    'goods_picked_up > in_transit: driver',
    'goods_picked_up > delivered: admin',
    'goods_picked_up > cancelled: admin',
    'in_transit > delivered: driver, admin',
    'in_transit > cancelled: admin',
    'delivered > completed: customer, admin',
  ])
})

it('goes from pickup to proof of delivery to confirmed receipt', async () => {
  const provider = await verifiedProvider(admin)
  const outsider = await verifiedProvider(admin)
  const { driver, vehicleId } = provider
  const code = await book(customer, fixedBooking())
  await accept(provider, code).expect(200)
  const job = `/api/driver/goods/jobs/${code}`
  const proof = (photoIds: string[], note?: string) => driver.send('post', `${job}/proof`, { photoIds, note })

  // Steps cannot be skipped or made by somebody else.
  await setStatus(driver, code, 'in_transit').expect(409)
  await setStatus(driver, code, 'completed').expect(400)
  await setStatus(outsider.driver, code, 'driver_arrived').expect(404)
  await outsider.driver.get(job).expect(404)
  await customer.send('post', `/api/goods/bookings/${code}/confirm-receipt`).expect(409)
  const photo = await storedFile(driver, 'delivery_proof')
  await proof([photo]).expect(409)
  await driver.send('delete', `/api/driver/goods/vehicles/${vehicleId}`).expect(409)

  await advance(driver, code, 'driver_arrived', 'goods_picked_up')
  await setStatus(driver, code, 'goods_picked_up').expect(409)
  await customer.send('post', `/api/goods/bookings/${code}/cancel`).expect(409)
  await driver.send('post', `${job}/cancel`, { reason: 'Changed my mind' }).expect(409)
  await advance(driver, code, 'in_transit')
  assert.match((await setStatus(driver, code, 'delivered').expect(409)).body.message, /photo/)

  await proof([await storedFile(outsider.driver, 'delivery_proof')]).expect(404)
  await proof([await storedFile(driver, 'vehicle_photo')]).expect(404)
  const { body } = await proof([photo], 'Left with the guard').expect(200)
  assert.deepEqual(body.proof, { photoIds: [photo], note: 'Left with the guard' })
  const { body: delivered } = await setStatus(driver, code, 'delivered').expect(200)
  assert.equal(delivered.deliveryConfirmation.method, 'photo')
  assert.equal(delivered.receiptConfirmedAt, undefined, 'the customer confirms separately')
  const extra = await Promise.all([1, 2, 3, 4, 5].map(() => storedFile(driver, 'delivery_proof')))
  await proof(extra).expect(409)

  const file = `/api/goods/bookings/${code}/files/${photo}`
  assert.match((await customer.get(file).expect(200)).body.url, /expires_at=/)
  await (await signUp('passenger')).get(file).expect(404)
  await outsider.driver.get(`/api/driver/goods/files/${code}/${photo}`).expect(409)

  const { body: done } = await customer
    .send('post', `/api/goods/bookings/${code}/confirm-receipt`)
    .expect(200)
  assert.equal(done.status, 'completed')
  assert.ok(done.receiptConfirmedAt)
  assert.equal(done.driver.phone, undefined, 'the phone number is no longer shared')
  await customer.send('post', `/api/goods/bookings/${code}/confirm-receipt`).expect(409)
  await proof([await storedFile(driver, 'delivery_proof')]).expect(409)
  const profile = await GoodsProviderProfileModel.findOne({ user: driver.id })
  assert.equal(profile?.jobsCompleted, 1)
})

it('customers can cancel until pickup', async () => {
  const provider = await verifiedProvider(admin)
  const first = await book(customer, fixedBooking())
  const { body } = await customer.send('post', `/api/goods/bookings/${first}/cancel`).expect(200)
  assert.equal(body.status, 'cancelled')
  assert.equal(body.cancelledBy, 'customer')
  assert.ok(!('cancelReason' in body))
  await customer.send('post', `/api/goods/bookings/${first}/cancel`).expect(409)
  await accept(provider, first).expect(409)

  const second = await book(customer, fixedBooking())
  await accept(provider, second).expect(200)
  await customer.send('post', `/api/goods/bookings/${second}/cancel`).expect(200)
  const { body: job } = await provider.driver.get(`/api/driver/goods/jobs/${second}`).expect(200)
  for (const hidden of [job.customer.phone, job.pickup.address, job.instructions]) {
    assert.equal(hidden, undefined)
  }
})
