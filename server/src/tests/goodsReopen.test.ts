import assert from 'node:assert/strict'
import { before, it } from 'node:test'
import { GoodsBookingModel } from '../models/GoodsBooking.js'
import { GoodsQuoteModel } from '../models/GoodsQuote.js'
import { NotificationModel } from '../models/Notification.js'
import { hasContactDetails } from '../utils/contactDetails.js'
import {
  adminWithCategories,
  advance,
  book,
  fixedBooking,
  goodsBooking,
  quote,
  VEHICLE_FARE,
  verifiedProvider,
} from './goodsHelpers.js'
import { dayFromNow, signUp, useDatabase, type Actor } from './helpers.js'

useDatabase()

type Provider = Awaited<ReturnType<typeof verifiedProvider>>
let customer: Actor
let a: Provider
let b: Provider
before(async () => {
  const admin = await adminWithCategories()
  customer = await signUp('passenger', 'Asha Customer')
  a = await verifiedProvider(admin, { name: 'Driver A' })
  b = await verifiedProvider(admin, { name: 'Driver B' })
})

const accept = ({ driver, vehicleId }: Provider, code: string) =>
  driver.send('post', `/api/driver/goods/requests/${code}/accept`, { vehicleId })
const giveUp = ({ driver }: Provider, code: string) =>
  driver.send('post', `/api/driver/goods/jobs/${code}/cancel`, { reason: 'The vehicle broke down' })
const setStatus = ({ driver }: Provider, code: string, body: object) =>
  driver.send('post', `/api/driver/goods/jobs/${code}/status`, body)
const view = async (code: string) =>
  (await customer.get(`/api/goods/bookings/${code}`).expect(200)).body

it('a driver giving up a fixed-price job returns it to other drivers', async () => {
  const code = await book(customer, fixedBooking())
  await accept(a, code).expect(200)
  await a.driver.send('post', `/api/driver/goods/jobs/${code}/cancel`, {}).expect(400)
  await giveUp(b, code).expect(404)
  await advance(a.driver, code, 'driver_arrived')
  await giveUp(a, code).expect(204)

  const booking = await view(code)
  assert.equal(booking.status, 'requested')
  assert.equal(booking.driver, undefined)
  assert.equal(booking.vehicle, undefined)
  assert.equal(booking.price.kind, 'estimated', 'nothing is agreed any more')
  assert.equal(booking.previousDrivers.length, 1)
  const [previous] = booking.previousDrivers
  assert.deepEqual(
    [previous.name, previous.total, previous.reason],
    ['Driver A', VEHICLE_FARE, 'The vehicle broke down'],
  )
  assert.deepEqual(
    booking.history.map(({ status }: { status: string }) => status),
    ['requested', 'confirmed', 'driver_assigned', 'driver_arrived', 'requested'],
  )
  const saved = await GoodsBookingModel.findOne({ code })
  assert.equal(saved?.previousAssignments[0]?.vehicleSnapshot?.model, 'Tata Ace Gold')

  const notice = await NotificationModel.findOne({ user: customer.id, kind: 'goods' })
  assert.match(notice!.body, new RegExp(code))

  // The first driver has lost it for good. The second can take it.
  await a.driver.get(`/api/driver/goods/jobs/${code}`).expect(404)
  await a.driver.get(`/api/driver/goods/requests/${code}`).expect(404)
  await accept(a, code).expect(404)
  const { body: list } = await a.driver.get('/api/driver/goods/requests?limit=100').expect(200)
  assert.ok(!list.items.some(({ id }: { id: string }) => id === code))
  await accept(b, code).expect(200)
  assert.equal((await view(code)).driver.name, 'Driver B')
})

it('a driver giving up a quoted job lets others quote again', async () => {
  const code = await book(customer)
  const id = await quote(a.driver, code, a.vehicleId)
  await customer.send('post', `/api/goods/bookings/${code}/quotes/${id}/select`).expect(200)
  await giveUp(a, code).expect(204)

  assert.equal((await view(code)).status, 'quotation_pending')
  assert.equal((await GoodsQuoteModel.findById(id))?.status, 'withdrawn')
  await a.driver
    .send('post', `/api/driver/goods/requests/${code}/quote`, { vehicleId: a.vehicleId, vehicleFare: 1 })
    .expect(404)
  const next = await quote(b.driver, code, b.vehicleId)
  await customer.send('post', `/api/goods/bookings/${code}/quotes/${next}/select`).expect(200)
  assert.equal((await view(code)).driver.name, 'Driver B')
})

it('a reopened booking stays open long enough to be answered', async () => {
  const date = dayFromNow(5)
  const later = await book(customer, fixedBooking({ timing: { type: 'scheduled', date, time: 600 } }))
  await accept(a, later).expect(200)
  await giveUp(a, later).expect(204)
  assert.equal((await view(later)).openUntil, Date.parse(`${date}T10:00:00+05:30`))

  const soon = await book(customer, fixedBooking())
  await accept(a, soon).expect(200)
  await GoodsBookingModel.updateOne({ code: soon }, { openUntil: new Date(Date.now() - 1000) })
  await giveUp(a, soon).expect(204)
  assert.equal((await view(soon)).isExpired, false)
  await accept(b, soon).expect(200)
})

it('after pickup only an admin can stop a job', async () => {
  const code = await book(customer, fixedBooking())
  await accept(a, code).expect(200)
  await advance(a.driver, code, 'driver_arrived', 'goods_picked_up')
  assert.match((await giveUp(a, code).expect(409)).body.message, /Contact SeatGo/)
  await advance(a.driver, code, 'in_transit')
  await giveUp(a, code).expect(409)
  assert.equal((await view(code)).status, 'in_transit')
})

it('giving up and cancelling at the same moment leaves one clear result', async () => {
  for (let round = 0; round < 4; round += 1) {
    const code = await book(customer, fixedBooking())
    await accept(a, code).expect(200)
    const [driverResult, customerResult] = await Promise.all([
      giveUp(a, code),
      customer.send('post', `/api/goods/bookings/${code}/cancel`),
    ])
    const saved = (await GoodsBookingModel.findOne({ code }))!
    const released = saved.previousAssignments.length
    assert.equal(released, driverResult.status === 204 ? 1 : 0)
    assert.equal(saved.driver === undefined, released === 1)
    assert.equal(saved.status, customerResult.status === 200 ? 'cancelled' : 'requested')
    assert.ok(driverResult.status === 204 || customerResult.status === 200)
  }
})

it('the customer’s code proves a delivery when photos cannot be uploaded', async () => {
  const code = await book(customer, fixedBooking())
  await accept(a, code).expect(200)
  await advance(a.driver, code, 'driver_arrived', 'goods_picked_up')
  assert.equal((await view(code)).deliveryCode, undefined)
  await advance(a.driver, code, 'in_transit')

  const { deliveryCode } = await view(code)
  assert.match(deliveryCode, /^\d{6}$/)
  const { body: job } = await a.driver.get(`/api/driver/goods/jobs/${code}`).expect(200)
  assert.ok(!JSON.stringify(job).includes(deliveryCode), 'the driver has to ask for it')

  const wrong = deliveryCode === '000000' ? '111111' : '000000'
  await setStatus(a, code, { status: 'delivered', deliveryCode: '12' }).expect(400)
  await setStatus(a, code, { status: 'delivered', deliveryCode: wrong }).expect(400)
  await setStatus(b, code, { status: 'delivered', deliveryCode }).expect(404)
  const { body } = await setStatus(a, code, { status: 'delivered', deliveryCode }).expect(200)
  assert.equal(body.deliveryConfirmation.method, 'code')
  assert.deepEqual(body.proof.photoIds, [])
  assert.equal(body.receiptConfirmedAt, undefined)
  await customer.send('post', `/api/goods/bookings/${code}/confirm-receipt`).expect(200)
})

it('guessing the delivery code stops after five tries, but a photo still works', async () => {
  const code = await book(customer, fixedBooking())
  await accept(a, code).expect(200)
  await advance(a.driver, code, 'driver_arrived', 'goods_picked_up', 'in_transit')
  const { deliveryCode } = await view(code)
  const guesses = Array.from({ length: 8 }, (_, i) => String(i).repeat(6)).filter((g) => g !== deliveryCode)
  const answers = await Promise.all(
    guesses.map((guess) => setStatus(a, code, { status: 'delivered', deliveryCode: guess })),
  )
  assert.equal(answers.filter(({ status }) => status === 400).length, 5)
  await setStatus(a, code, { status: 'delivered', deliveryCode }).expect(409)
  await advance(a.driver, code, 'delivered')
})

it('keeps contact details out of what drivers see before a job is agreed', async () => {
  const { goods } = goodsBooking()
  const attempt = (changes: object) => customer.send('post', '/api/goods/bookings', goodsBooking(changes))
  const { body } = await attempt({ goods: { ...goods, description: 'Sofa, call 98765 43210' } }).expect(400)
  assert.equal(body.errors[0].path, 'goods.description')
  await attempt({
    delivery: { locality: 'Kalpetta 9876543210', address: 'Opposite the hall' },
  }).expect(400)
  const code = await book(customer)
  await a.driver
    .send('post', `/api/driver/goods/requests/${code}/quote`, {
      vehicleId: a.vehicleId,
      vehicleFare: 1500,
      note: 'WhatsApp me on wa.me/919876543210',
    })
    .expect(400)
})

it('recognises contact details without tripping over sizes and weights', () => {
  for (const text of [
    '9876543210',
    'call +91 98765-43210 now',
    '98765 43210 2 sofas',
    '9 8 7 6 5 4 3 2 1 0',
    '(0483) 276 1234',
    '൯൮൭൬൫൪൩൨൧൦',
    '９８７６５４３２１０',
    'asha@example.com',
    'pay asha@okaxis',
    'see www.example.org',
  ]) {
    assert.equal(hasContactDetails(text), true, text)
  }
  for (const text of [
    'A sofa and two chairs',
    '200 x 300 x 400 cm, 1500 kg',
    '600 300 400 500',
    '12 boxes of 24, 50 kg each',
    'Model 2024-25, 3.5 hp pump',
    'Order 1234567',
    '10 boxes @ 20kg',
    '10 boxes @20kg',
    'അലമാര, 2 എണ്ണം',
  ]) {
    assert.equal(hasContactDetails(text), false, text)
  }
})
