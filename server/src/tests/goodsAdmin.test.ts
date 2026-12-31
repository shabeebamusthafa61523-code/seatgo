import assert from 'node:assert/strict'
import { before, it, mock } from 'node:test'
import { v2 as cloudinary } from 'cloudinary'
import { GoodsVehicleCategoryModel } from '../models/GoodsVehicleCategory.js'
import { addStartingCategories } from '../services/goodsPricing.service.js'
import {
  adminWithCategories,
  advance,
  book,
  fixedBooking,
  goodsBooking,
  RATES,
  storedFile,
  VEHICLE_FARE,
  verifiedProvider,
} from './goodsHelpers.js'
import { signUp, useDatabase, type Actor } from './helpers.js'

useDatabase()

let admin: Actor
let customer: Actor
before(async () => {
  admin = await adminWithCategories()
  customer = await signUp('passenger', 'Asha Customer')
})

const estimate = (changes: object = {}) =>
  customer.send('post', '/api/goods/estimate', {
    pickup: { place: 'perinthalmanna' },
    delivery: { place: 'kozhikode' },
    weightKg: 200,
    vehicleCategory: 'mini-truck',
    loadingAssistance: false,
    unloadingAssistance: false,
    ...changes,
  })
const change = (key: string, changes: object) =>
  admin.send('patch', `/api/admin/goods/categories/${key}`, changes)

it('only admins reach the goods admin pages', async () => {
  const driver = await signUp('driver')
  for (const actor of [customer, driver]) {
    for (const path of ['stats', 'audit', 'categories', 'bookings', 'providers', 'vehicles', 'complaints']) {
      await actor.get(`/api/admin/goods/${path}`).expect(403)
    }
    await actor.send('patch', '/api/admin/goods/categories/mini-truck', { name: 'Mine' }).expect(403)
  }
})

it('the starting categories have no prices, and adding them again changes nothing', async () => {
  const { body } = await customer.get('/api/goods/categories').expect(200)
  assert.equal(body.length, 6)
  assert.equal(body[1].pricing.baseFare, RATES.pricing.baseFare)
  assert.ok(body.filter(({ pricing }: { pricing?: object }) => !pricing).length === 5)
  assert.equal(await addStartingCategories(), 0)
  assert.ok((await GoodsVehicleCategoryModel.findOne({ key: 'mini-truck' }))?.pricing)
})

it('estimates from the admin’s rates, with help priced separately', async () => {
  const { body } = await estimate({ loadingAssistance: true, unloadingAssistance: true }).expect(200)
  assert.equal(body.status, 'estimated')
  assert.deepEqual(body.estimate, {
    distanceKm: 66,
    vehicleFare: VEHICLE_FARE,
    loadingCharge: 150,
    unloadingCharge: 100,
    total: VEHICLE_FARE + 250,
  })
  // 21 km would be 720, below the minimum.
  const short = await estimate({ delivery: { place: 'malappuram' } }).expect(200)
  assert.equal(short.body.estimate.vehicleFare, 800)
})

it('asks for a quote whenever a price would be a guess', async () => {
  const cases = [
    { vehicleCategory: 'pickup-truck' },
    { delivery: { locality: 'Kalpetta' } },
    { delivery: { place: 'perinthalmanna' } },
    { pickup: { place: 'perinthalmanna', pin: { lat: 9.93, lng: 76.26 } } },
  ]
  for (const changes of cases) {
    const { body } = await estimate(changes).expect(200)
    assert.equal(body.status, 'quotation_required', JSON.stringify(changes))
    assert.ok(body.reason)
    assert.equal(body.estimate, undefined)
  }
  await change('mini-truck', { loadingCharge: null }).expect(200)
  assert.equal((await estimate({ loadingAssistance: true })).body.status, 'quotation_required')
  assert.equal((await estimate()).body.status, 'estimated')
  await change('mini-truck', { loadingCharge: RATES.loadingCharge }).expect(200)
})

it('says whether a driver is available', async () => {
  const trip = { pickup: { locality: 'Munnar', district: 'idukki' } }
  assert.equal((await estimate(trip).expect(200)).body.driversAvailable, false)
  await verifiedProvider(admin, { areas: { operatingDistricts: ['idukki'] } })
  assert.equal((await estimate(trip).expect(200)).body.driversAvailable, true)
  assert.equal((await estimate({ ...trip, weightKg: 751 }).expect(200)).body.driversAvailable, false)
})

it('admins rename, price, limit, disable and add categories without new code', async () => {
  await admin
    .send('post', '/api/admin/goods/categories', { key: 'Bad Key', name: 'Tanker' })
    .expect(400)
  const input = { key: 'tanker', name: 'Water Tanker', maxLoadKg: 5000, ...RATES }
  await admin.send('post', '/api/admin/goods/categories', input).expect(201)
  await admin.send('post', '/api/admin/goods/categories', input).expect(409)
  assert.equal((await estimate({ vehicleCategory: 'tanker' })).body.estimate.total, VEHICLE_FARE)
  await estimate({ vehicleCategory: 'tanker', weightKg: 5001 }).expect(400)

  await change('tanker', { pricing: { baseFare: 1 } }).expect(400)
  await change('tanker', { pricing: { ...RATES.pricing, baseFare: -5 } }).expect(400)
  await change('tanker', {}).expect(400)
  await change('missing', { name: 'Nothing' }).expect(404)
  assert.equal((await change('tanker', { name: 'Tanker', pricing: null }).expect(200)).body.name, 'Tanker')
  assert.equal((await estimate({ vehicleCategory: 'tanker' })).body.status, 'quotation_required')

  await change('tanker', { isActive: false }).expect(200)
  const { body } = await customer.get('/api/goods/categories').expect(200)
  assert.ok(!body.some(({ key }: { key: string }) => key === 'tanker'))
  await estimate({ vehicleCategory: 'tanker' }).expect(409)
  await customer
    .send('post', '/api/goods/bookings', goodsBooking({ vehicleCategory: 'tanker' }))
    .expect(409)
})

it('a price change stops bookings at the old estimate, but not agreed ones', async () => {
  const provider = await verifiedProvider(admin)
  const code = await book(customer, fixedBooking())
  await change('mini-truck', { pricing: { ...RATES.pricing, baseFare: 600 } }).expect(200)
  await customer.send('post', '/api/goods/bookings', fixedBooking()).expect(409)
  const { body } = await provider.driver
    .send('post', `/api/driver/goods/requests/${code}/accept`, { vehicleId: provider.vehicleId })
    .expect(200)
  assert.equal(body.price.total, VEHICLE_FARE)
  await change('mini-truck', RATES).expect(200)
})

it('suspension stops new jobs, lets current ones finish, and can be undone', async () => {
  const { driver, vehicleId } = await verifiedProvider(admin)
  const accept = (code: string) =>
    driver.send('post', `/api/driver/goods/requests/${code}/accept`, { vehicleId })
  const current = await book(customer, fixedBooking())
  await accept(current).expect(200)

  const path = `/api/admin/goods/providers/${driver.id}/suspension`
  await admin.send('patch', path, { isSuspended: true }).expect(400)
  await admin.send('patch', path, { isSuspended: true, reason: 'Unsafe loading' }).expect(200)
  const { body } = await admin.get('/api/admin/goods/providers?suspended=true').expect(200)
  assert.deepEqual(body.items.map(({ id }: { id: string }) => id), [driver.id])
  await driver.get('/api/driver/goods/requests').expect(403)
  const next = await book(customer, fixedBooking())
  await accept(next).expect(403)
  await advance(driver, current, 'driver_arrived')
  // The taxi side of the account is separate.
  await driver.get('/api/driver/rides').expect(200)

  await admin.send('patch', path, { isSuspended: false }).expect(200)
  await accept(next).expect(200)
})

it('admins find, open, cancel and complete bookings', async () => {
  const { driver, vehicleId } = await verifiedProvider(admin)
  const photo = await storedFile(customer, 'goods_photo')
  const goods = { ...goodsBooking().goods, photoIds: [photo] }
  const code = await book(customer, fixedBooking({ goods }))
  const path = `/api/admin/goods/bookings/${code}`
  await driver.send('post', `/api/driver/goods/requests/${code}/accept`, { vehicleId }).expect(200)

  const found = await admin.get(`/api/admin/goods/bookings?search=${code.toLowerCase()}`).expect(200)
  assert.equal(found.body.total, 1)
  assert.ok(!JSON.stringify(found.body).includes('+91'), 'lists hold no phone numbers')
  assert.equal((await admin.get('/api/admin/goods/bookings?search=asha&status=cancelled')).body.total, 0)
  await admin.get('/api/admin/goods/bookings?status=lost').expect(400)
  const { body } = await admin.get(path).expect(200)
  assert.equal(body.customerId, customer.id)
  assert.equal(body.driver.id, driver.id)
  await admin.get(`${path}/files/${photo}`).expect(200)

  const reason = 'The customer cannot be reached'
  await admin.send('post', `${path}/complete`, { reason }).expect(409)
  await advance(driver, code, 'driver_arrived', 'goods_picked_up', 'in_transit', 'delivered')
  await admin.send('post', `${path}/cancel`, { reason }).expect(409)
  await admin.send('post', `${path}/complete`, {}).expect(400)
  const done = await admin.send('post', `${path}/complete`, { reason }).expect(200)
  assert.equal(done.body.status, 'completed')
  assert.equal(done.body.receiptConfirmedAt, undefined)

  // A delivery that the driver could not prove.
  const stuck = await book(customer, fixedBooking())
  await driver.send('post', `/api/driver/goods/requests/${stuck}/accept`, { vehicleId }).expect(200)
  const deliver = (input: object) => admin.send('post', `/api/admin/goods/bookings/${stuck}/deliver`, input)
  await deliver({ reason }).expect(409)
  await advance(driver, stuck, 'driver_arrived', 'goods_picked_up', 'in_transit')
  await deliver({}).expect(400)
  const resolved = await deliver({ reason: 'Confirmed with both by phone' }).expect(200)
  assert.equal(resolved.body.deliveryConfirmation.method, 'admin')
  assert.ok(!('deliveryCode' in resolved.body))
  await customer.send('post', `/api/goods/bookings/${stuck}/confirm-receipt`).expect(200)

  // Only an admin can stop goods that are already on the road.
  const second = await book(customer, fixedBooking())
  await driver.send('post', `/api/driver/goods/requests/${second}/accept`, { vehicleId }).expect(200)
  await advance(driver, second, 'driver_arrived', 'goods_picked_up', 'in_transit')
  const cancelled = await admin
    .send('post', `/api/admin/goods/bookings/${second}/cancel`, { reason: 'Accident on the road' })
    .expect(200)
  assert.equal(cancelled.body.cancelledBy, 'admin')

  const stats = (await admin.get('/api/admin/goods/stats').expect(200)).body
  assert.ok(stats.bookings.completed >= 1 && stats.bookings.cancelled >= 1)
})

it('handles complaints from start to finish', async () => {
  const code = await book(customer)
  const send = () =>
    customer.send('post', `/api/goods/bookings/${code}/complaints`, {
      category: 'goods_damage',
      description: 'A chair arrived with a broken leg.',
    })
  const { body } = await send().expect(201)
  await send().expect(409)
  const { body: list } = await admin.get('/api/admin/goods/complaints?status=open').expect(200)
  assert.equal(list.items[0].bookingId, code)
  assert.equal(list.items[0].reporter.name, 'Asha Customer')

  const update = (input: object) => admin.send('patch', `/api/admin/goods/complaints/${body.id}`, input)
  await update({ status: 'in_review' }).expect(200)
  await update({ status: 'resolved' }).expect(400)
  await update({ status: 'resolved', resolution: 'The driver paid for the repair' }).expect(200)
  await update({ status: 'in_review' }).expect(409)
  const own = await customer.get(`/api/goods/bookings/${code}/complaints`).expect(200)
  assert.equal(own.body[0].status, 'resolved')
})

it('writes an audit log of its own, apart from the one for rides', async () => {
  const actionsAt = async (path: string) =>
    (await admin.get(`${path}?limit=100`).expect(200)).body.items.map(
      ({ action }: { action: string }) => action,
    ) as string[]
  const goods = new Set(await actionsAt('/api/admin/goods/audit'))
  for (const action of [
    'goods_provider.verified',
    'goods_provider.suspended',
    'goods_provider.reactivated',
    'goods_vehicle.approved',
    'goods_category.created',
    'goods_category.updated',
    'goods_booking.cancelled',
    'goods_booking.completed',
    'goods_booking.delivered',
    'goods_file.accessed',
    'goods_complaint.updated',
  ]) {
    assert.ok(goods.has(action), action)
  }
  const rides = await actionsAt('/api/admin/audit')
  assert.ok(rides.includes('document.approved'))
  assert.ok(!rides.some((action) => action.startsWith('goods_')), 'the current page cannot show these')
})

it('uploads goods and delivery photos privately, checking the real file', async () => {
  const driver = await signUp('driver')
  const file = { mimeType: 'image/jpeg', bytes: 2000, fileName: 'sofa.jpg' }
  const sign = (actor: Actor, purpose: string, changes: object = {}) =>
    actor.send('post', '/api/uploads/sign', { ...file, purpose, ...changes })

  await sign(customer, 'delivery_proof').expect(403)
  await sign(customer, 'vehicle_photo').expect(403)
  await sign(customer, 'goods_photo', { mimeType: 'application/pdf' }).expect(400)
  await sign(customer, 'goods_photo', { bytes: 6 * 1024 * 1024 }).expect(400)
  const { body: proof } = await sign(driver, 'delivery_proof').expect(200)
  assert.equal(proof.type, 'authenticated')
  const { body: signed } = await sign(customer, 'goods_photo').expect(200)
  assert.equal(signed.type, 'authenticated')
  assert.equal(signed.visibility, 'private')
  assert.ok(!signed.allowedMimeTypes.includes('application/pdf'))

  // Cloudinary itself is replaced, so nothing leaves this computer.
  let head: number[] = []
  let bytes = 2000
  mock.method(cloudinary.api, 'resource', (publicId: string) =>
    Promise.resolve({
      public_id: publicId,
      resource_type: 'image',
      type: 'authenticated',
      bytes,
      format: 'jpg',
      secure_url: 'https://res.cloudinary.com/test-cloud/secret.jpg',
    }),
  )
  const destroy = mock.method(cloudinary.uploader, 'destroy', () => Promise.resolve({ result: 'ok' }))
  mock.method(globalThis, 'fetch', () => Promise.resolve(new Response(Buffer.from(head))))
  const finalize = (actor: Actor, publicId: string) =>
    actor.send('post', '/api/uploads/finalize', {
      purpose: 'goods_photo',
      publicId,
      resourceType: 'image',
      fileName: 'sofa.jpg',
    })
  try {
    head = [...Buffer.from('<html>not a photo</html>')]
    await finalize(customer, signed.publicId).expect(415)
    head = [...Buffer.from('%PDF-1.4')]
    await finalize(customer, signed.publicId).expect(415)
    head = [0xff, 0xd8, 0xff, 0xe0]
    bytes = 6 * 1024 * 1024
    await finalize(customer, signed.publicId).expect(400)
    assert.equal(destroy.mock.callCount(), 3, 'refused files are removed')

    bytes = 2000
    await finalize(await signUp('passenger'), signed.publicId).expect(403)
    const { body } = await finalize(customer, signed.publicId).expect(201)
    assert.equal(body.secureUrl, undefined)
    assert.ok(body.retainUntil)
    await driver.send('delete', `/api/uploads/${body.id}`).expect(404)
    await customer.send('delete', `/api/uploads/${body.id}`).expect(204)
  } finally {
    mock.restoreAll()
  }
})
