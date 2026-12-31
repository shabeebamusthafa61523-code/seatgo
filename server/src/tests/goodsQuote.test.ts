import assert from 'node:assert/strict'
import { before, it } from 'node:test'
import { GoodsBookingModel } from '../models/GoodsBooking.js'
import { GoodsQuoteModel } from '../models/GoodsQuote.js'
import {
  adminWithCategories,
  book,
  fixedBooking,
  goodsBooking,
  quote,
  verifiedProvider,
} from './goodsHelpers.js'
import { dayFromNow, signUp, useDatabase, type Actor } from './helpers.js'

useDatabase()

let admin: Actor
let customer: Actor
let a: Awaited<ReturnType<typeof verifiedProvider>>
let b: typeof a
before(async () => {
  admin = await adminWithCategories()
  customer = await signUp('passenger')
  a = await verifiedProvider(admin, { name: 'Driver A' })
  b = await verifiedProvider(admin, { name: 'Driver B' })
})

const statusOf = async (code: string) => (await GoodsBookingModel.findOne({ code }))?.status
const quotesOf = async (code: string) =>
  (await customer.get(`/api/goods/bookings/${code}/quotes`).expect(200)).body as {
    id: string
    total: number
    driver: { name: string }
  }[]
const select = (code: string, id: string) =>
  customer.send('post', `/api/goods/bookings/${code}/quotes/${id}/select`)

it('compares quotes and confirms the chosen one', async () => {
  const code = await book(customer, goodsBooking({ loadingAssistance: true }))
  await quote(a.driver, code, a.vehicleId, { vehicleFare: 1500, loadingCharge: 200 })
  assert.equal(await statusOf(code), 'quotation_received')
  const chosen = await quote(b.driver, code, b.vehicleId, { vehicleFare: 1400, loadingCharge: 250 })

  const quotes = await quotesOf(code)
  assert.deepEqual(quotes.map(({ total, driver }) => [driver.name, total]), [
    ['Driver B', 1650],
    ['Driver A', 1700],
  ])
  assert.ok(!JSON.stringify(quotes).includes('KL 10'), 'no number plates yet')
  assert.ok(!JSON.stringify(quotes).includes(b.driver.account.phone.slice(-5)))

  const { body } = await select(code, chosen).expect(200)
  assert.equal(body.status, 'confirmed')
  assert.equal(body.driver.name, 'Driver B')
  assert.deepEqual(
    [body.price.kind, body.price.source, body.price.vehicleFare, body.price.loadingCharge, body.price.total],
    ['confirmed', 'quote', 1400, 250, 1650],
  )
  const saved = await GoodsQuoteModel.find({ driver: a.driver.id }).sort({ createdAt: -1 })
  assert.equal(saved[0]?.status, 'not_selected')

  // The chosen driver confirms the job. The other one has no access to it.
  const path = `/api/driver/goods/jobs/${code}/status`
  await a.driver.send('post', path, { status: 'driver_assigned' }).expect(404)
  await b.driver.send('post', path, { status: 'driver_assigned' }).expect(200)
})

it('checks a quote against the request', async () => {
  const send = (code: string, changes: object) =>
    a.driver.send('post', `/api/driver/goods/requests/${code}/quote`, {
      vehicleId: a.vehicleId,
      vehicleFare: 1500,
      ...changes,
    })
  const code = await book(customer)
  await send(code, { vehicleFare: 0 }).expect(400)
  await send(code, { vehicleFare: 10.5 }).expect(400)
  await send(code, { validHours: 1000 }).expect(400)
  await send(code, { loadingCharge: 100 }).expect(400)
  await send(code, { vehicleId: b.vehicleId }).expect(404)
  await send(await book(customer, fixedBooking()), {}).expect(409)
  await customer
    .send('post', `/api/driver/goods/requests/${code}/quote`, { vehicleId: a.vehicleId, vehicleFare: 1 })
    .expect(403)
  assert.equal(await statusOf(code), 'quotation_pending')
})

it('a new quote replaces the driver’s last one', async () => {
  const code = await book(customer)
  const old = await quote(a.driver, code, a.vehicleId, { vehicleFare: 1500 })
  await quote(a.driver, code, a.vehicleId, { vehicleFare: 1300 })
  assert.deepEqual((await quotesOf(code)).map(({ total }) => total), [1300])
  await select(code, old).expect(409)
})

it('withdrawing the last quote puts the booking back to waiting', async () => {
  const code = await book(customer)
  const id = await quote(a.driver, code, a.vehicleId)
  await quote(b.driver, code, b.vehicleId)
  const withdraw = ({ driver }: typeof a) =>
    driver.send('delete', `/api/driver/goods/requests/${code}/quote`)
  await withdraw(a).expect(204)
  assert.equal(await statusOf(code), 'quotation_received')
  await select(code, id).expect(409)
  await withdraw(a).expect(404)
  await withdraw(b).expect(204)
  assert.equal(await statusOf(code), 'quotation_pending')
})

it('expired quotes cannot be seen or chosen', async () => {
  const code = await book(customer)
  const id = await quote(a.driver, code, a.vehicleId, { validHours: 1 })
  await GoodsQuoteModel.updateOne({ _id: id }, { expiresAt: new Date(Date.now() - 1000) })
  assert.deepEqual(await quotesOf(code), [])
  assert.match((await select(code, id).expect(409)).body.message, /expired/)
})

it('a quote never outlasts the pickup time', async () => {
  const timing = { type: 'scheduled', date: dayFromNow(1), time: 0 }
  const code = await book(customer, goodsBooking({ timing }))
  const { body } = await a.driver
    .send('post', `/api/driver/goods/requests/${code}/quote`, {
      vehicleId: a.vehicleId,
      vehicleFare: 1000,
      validHours: 72,
    })
    .expect(201)
  assert.equal(body.expiresAt, Date.parse(`${timing.date}T00:00:00+05:30`))
})

it('choosing two quotes together confirms one', async () => {
  for (let round = 0; round < 3; round += 1) {
    const code = await book(customer)
    const ids = [await quote(a.driver, code, a.vehicleId), await quote(b.driver, code, b.vehicleId)]
    const answers = await Promise.all(ids.map((id) => select(code, id)))
    assert.deepEqual(answers.map(({ status }) => status).sort(), [200, 409])
    const booking = await GoodsBookingModel.findOne({ code })
    const selected = await GoodsQuoteModel.find({ booking: booking!._id, status: 'selected' })
    assert.equal(selected.length, 1)
    assert.ok(selected[0]!.driver.equals(booking!.driver!))
  }
})

it('choosing and withdrawing a quote together cannot both succeed', async () => {
  for (let round = 0; round < 3; round += 1) {
    const code = await book(customer)
    const id = await quote(a.driver, code, a.vehicleId)
    const [chosen, withdrawn] = await Promise.all([
      select(code, id),
      a.driver.send('delete', `/api/driver/goods/requests/${code}/quote`),
    ])
    assert.equal(Number(chosen.status === 200) + Number(withdrawn.status === 204), 1)
    assert.equal(await statusOf(code), chosen.status === 200 ? 'confirmed' : 'quotation_pending')
  }
})

it('quotes of a suspended provider cannot be chosen', async () => {
  const c = await verifiedProvider(admin)
  const code = await book(customer)
  const id = await quote(c.driver, code, c.vehicleId)
  await admin
    .send('patch', `/api/admin/goods/providers/${c.driver.id}/suspension`, {
      isSuspended: true,
      reason: 'Repeated complaints',
    })
    .expect(200)
  assert.deepEqual(await quotesOf(code), [])
  await select(code, id).expect(409)
})

it('cancelling closes the quotes, and other customers cannot choose them', async () => {
  const code = await book(customer)
  const id = await quote(a.driver, code, a.vehicleId)
  const stranger = await signUp('passenger')
  await stranger.send('post', `/api/goods/bookings/${code}/quotes/${id}/select`).expect(404)
  await customer.send('post', `/api/goods/bookings/${code}/cancel`).expect(200)
  assert.equal((await GoodsQuoteModel.findById(id))?.status, 'closed')
  await select(code, id).expect(409)
})
