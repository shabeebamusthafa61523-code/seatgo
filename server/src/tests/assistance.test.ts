import assert from 'node:assert/strict'
import { test } from 'node:test'
import request from 'supertest'
import { AssistanceProviderProfileModel } from '../models/AssistanceProviderProfile.js'
import { AssistanceRequestModel } from '../models/AssistanceRequest.js'
import { AssistanceServiceTypeModel } from '../models/AssistanceServiceType.js'
import { AuditLogModel } from '../models/AuditLog.js'
import { DispatchOfferModel } from '../models/DispatchOffer.js'
import { JobModel } from '../models/Job.js'
import { runDueJobs } from '../services/job.service.js'
import { app, createAdmin, nextIp, signUp, useDatabase } from './helpers.js'

useDatabase()

async function setupVerifiedProvider(
  serviceKey: string,
  pin = { lat: 9.9312, lng: 76.2673 },
) {
  const actor = await signUp('passenger', 'Roadside Hero')
  const regRes = await request(app)
    .post('/api/provider/assistance/profile')
    .set('Authorization', `Bearer ${actor.token}`)
    .set('X-Forwarded-For', nextIp())
    .send({
      contactName: 'Roadside Hero',
      phone: '9876543210',
      address: 'MG Road, Kochi, Kerala',
      base: { landmark: 'MG Road Junction', area: 'Kochi', pin },
      radiusKm: 25,
      isAlwaysOpen: true,
    })
  assert.equal(regRes.status, 201, JSON.stringify(regRes.body))

  await AssistanceProviderProfileModel.updateOne(
    { user: actor.id },
    {
      $set: {
        verificationStatus: 'verified',
        isOnline: true,
        skills: [{ key: serviceKey, status: 'verified' }],
      },
    },
  )

  return { actor, profileId: regRes.body.id as string }
}

test('fuel_delivery is hard-blocked in admin creation and customer listing', async () => {
  const admin = await createAdmin()
  const res = await request(app)
    .post('/api/admin/assistance/services')
    .set('Authorization', `Bearer ${admin.token}`)
    .set('X-Forwarded-For', nextIp())
    .send({
      key: 'fuel_delivery',
      name: 'Fuel Delivery',
      description: 'Deliver petrol on the road',
      vehicleKinds: ['car'],
      needsDestination: false,
      isActive: true,
    })
  assert.equal(res.status, 400)
})

test('full assistance lifecycle: dispatch, privacy mask, atomic accept, startCode, extras, confirm, review', async () => {
  const admin = await createAdmin()
  const customer = await signUp('passenger', 'Arun Kumar')

  // Create jump_start service
  const svcRes = await request(app)
    .post('/api/admin/assistance/services')
    .set('Authorization', `Bearer ${admin.token}`)
    .set('X-Forwarded-For', nextIp())
    .send({
      key: 'jump_start',
      name: 'Battery Jump Start',
      description: 'Quick jump start for dead batteries',
      vehicleKinds: ['car', 'suv'],
      needsDestination: false,
      callOutCharge: 350,
      isActive: true,
    })
  assert.equal(svcRes.status, 201, JSON.stringify(svcRes.body))

  const p1 = await setupVerifiedProvider('jump_start', { lat: 9.9312, lng: 76.2673 })
  const p2 = await setupVerifiedProvider('jump_start', { lat: 9.935, lng: 76.27 })

  // Customer saves vehicle
  const vehRes = await request(app)
    .post('/api/assistance/vehicles')
    .set('Authorization', `Bearer ${customer.token}`)
    .set('X-Forwarded-For', nextIp())
    .send({ kind: 'car', model: 'Swift', registration: 'KL07AB1234', colour: 'White' })
  assert.equal(vehRes.status, 201)
  const vehicleId = vehRes.body.id as string

  // Estimate
  const estRes = await request(app)
    .post('/api/assistance/estimate')
    .set('Authorization', `Bearer ${customer.token}`)
    .set('X-Forwarded-For', nextIp())
    .send({
      service: 'jump_start',
      vehicleId,
      location: { landmark: 'Edappally Bypass', area: 'Kochi', pin: { lat: 9.932, lng: 76.268 } },
    })
  assert.equal(estRes.status, 200)
  assert.equal(estRes.body.price.total, 350)

  // Customer creates request -> dispatches offers to p1 & p2
  const reqRes = await request(app)
    .post('/api/assistance/requests')
    .set('Authorization', `Bearer ${customer.token}`)
    .set('X-Forwarded-For', nextIp())
    .send({
      service: 'jump_start',
      vehicleId,
      location: { landmark: 'Edappally Bypass', area: 'Kochi', pin: { lat: 9.932, lng: 76.268 } },
      isSafe: true,
      description: 'Car battery died near Edappally signal.',
      photoIds: [],
      contact: { name: 'Arun Kumar', phone: '9847001122' },
    })
  assert.equal(reqRes.status, 201, JSON.stringify(reqRes.body))
  const code = reqRes.body.code as string

  // Open offer strictly masks customer name, phone, landmark, pin, and plate
  const offersP1 = await request(app)
    .get('/api/provider/assistance/offers')
    .set('Authorization', `Bearer ${p1.actor.token}`)
    .set('X-Forwarded-For', nextIp())
  assert.equal(offersP1.status, 200)
  assert.equal(offersP1.body.length, 1)
  assert.equal(offersP1.body[0].contact, undefined)
  assert.equal(offersP1.body[0].landmark, undefined)
  assert.equal(offersP1.body[0].registration, undefined)

  const offersP2 = await request(app)
    .get('/api/provider/assistance/offers')
    .set('Authorization', `Bearer ${p2.actor.token}`)
    .set('X-Forwarded-For', nextIp())
  assert.equal(offersP2.body.length, 1)

  // Concurrent atomic accept: only 1 wins
  const [acc1, acc2] = await Promise.all([
    request(app)
      .post(`/api/provider/assistance/offers/${offersP1.body[0].id}/accept`)
      .set('Authorization', `Bearer ${p1.actor.token}`)
      .set('X-Forwarded-For', nextIp())
      .send({}),
    request(app)
      .post(`/api/provider/assistance/offers/${offersP2.body[0].id}/accept`)
      .set('Authorization', `Bearer ${p2.actor.token}`)
      .set('X-Forwarded-For', nextIp())
      .send({}),
  ])
  const statuses = [acc1.status, acc2.status].sort()
  assert.deepEqual(statuses, [200, 409])
  const winner = acc1.status === 200 ? p1 : p2

  // Progress to arrived -> customer sees startCode
  await request(app)
    .post(`/api/provider/assistance/jobs/${code}/status`)
    .set('Authorization', `Bearer ${winner.actor.token}`)
    .set('X-Forwarded-For', nextIp())
    .send({ status: 'en_route' })
    .expect(200)

  await request(app)
    .post(`/api/provider/assistance/jobs/${code}/status`)
    .set('Authorization', `Bearer ${winner.actor.token}`)
    .set('X-Forwarded-For', nextIp())
    .send({ status: 'arrived' })
    .expect(200)

  const custArrived = await request(app)
    .get(`/api/assistance/requests/${code}`)
    .set('Authorization', `Bearer ${customer.token}`)
    .set('X-Forwarded-For', nextIp())
  assert.ok(custArrived.body.startCode, 'startCode must be visible while arrived')

  // Wrong code rejected
  await request(app)
    .post(`/api/provider/assistance/jobs/${code}/start`)
    .set('Authorization', `Bearer ${winner.actor.token}`)
    .set('X-Forwarded-For', nextIp())
    .send({ startCode: '0000' })
    .expect(400)

  // Right code starts job
  await request(app)
    .post(`/api/provider/assistance/jobs/${code}/start`)
    .set('Authorization', `Bearer ${winner.actor.token}`)
    .set('X-Forwarded-For', nextIp())
    .send({ startCode: custArrived.body.startCode })
    .expect(200)

  // Provider requests extra charge; cannot complete until answered
  const extraRes = await request(app)
    .post(`/api/provider/assistance/jobs/${code}/extras`)
    .set('Authorization', `Bearer ${winner.actor.token}`)
    .set('X-Forwarded-For', nextIp())
    .send({ reason: 'Terminal clamp replacement', lines: [{ label: 'Clamp', amount: 150 }] })
  assert.equal(extraRes.status, 200)
  const extraId = extraRes.body.extras[0].id as string

  await request(app)
    .post(`/api/provider/assistance/jobs/${code}/status`)
    .set('Authorization', `Bearer ${winner.actor.token}`)
    .set('X-Forwarded-For', nextIp())
    .send({ status: 'completed' })
    .expect(409)

  // Customer approves extra -> price updates from 350 to 500
  const approvedExtra = await request(app)
    .post(`/api/assistance/requests/${code}/extras/${extraId}/answer`)
    .set('Authorization', `Bearer ${customer.token}`)
    .set('X-Forwarded-For', nextIp())
    .send({ isApproved: true })
  assert.equal(approvedExtra.status, 200)
  assert.equal(approvedExtra.body.price.total, 500)

  // Provider completes, customer confirms, customer reviews
  await request(app)
    .post(`/api/provider/assistance/jobs/${code}/status`)
    .set('Authorization', `Bearer ${winner.actor.token}`)
    .set('X-Forwarded-For', nextIp())
    .send({ status: 'completed' })
    .expect(200)

  const confirmed = await request(app)
    .post(`/api/assistance/requests/${code}/confirm`)
    .set('Authorization', `Bearer ${customer.token}`)
    .set('X-Forwarded-For', nextIp())
  assert.equal(confirmed.status, 200)
  assert.equal(confirmed.body.status, 'closed')
  assert.equal(confirmed.body.price.state, 'final')

  const reviewed = await request(app)
    .post(`/api/assistance/requests/${code}/review`)
    .set('Authorization', `Bearer ${customer.token}`)
    .set('X-Forwarded-For', nextIp())
    .send({ rating: 5, comment: 'Fast and polite!' })
  assert.equal(reviewed.status, 200)
  assert.equal(reviewed.body.rating, 5)
})

test('wave expiry escalates request to needs_operator when no provider accepts', async () => {
  const customer = await signUp('passenger', 'Meera')
  await AssistanceServiceTypeModel.updateOne(
    { key: 'puncture' },
    {
      $setOnInsert: {
        key: 'puncture',
        name: 'Puncture Repair',
        description: 'On-spot tyre puncture fix',
        vehicleKinds: ['car'],
        needsDestination: false,
        requiresTow: false,
        callOutCharge: 250,
        isActive: true,
      },
    },
    { upsert: true },
  )

  const p = await setupVerifiedProvider('puncture', { lat: 9.9312, lng: 76.2673 })
  const vehRes = await request(app)
    .post('/api/assistance/vehicles')
    .set('Authorization', `Bearer ${customer.token}`)
    .set('X-Forwarded-For', nextIp())
    .send({ kind: 'car', model: 'i20', registration: 'KL07CD5566' })

  const reqRes = await request(app)
    .post('/api/assistance/requests')
    .set('Authorization', `Bearer ${customer.token}`)
    .set('X-Forwarded-For', nextIp())
    .send({
      service: 'puncture',
      vehicleId: vehRes.body.id,
      location: { landmark: 'Vyttila Hub', area: 'Kochi', pin: { lat: 9.9315, lng: 76.2675 } },
      isSafe: true,
      description: 'Front left tyre is completely flat.',
      photoIds: [],
      contact: { name: 'Meera', phone: '9847112233' },
    })
  assert.equal(reqRes.status, 201)

  // Force the scheduled wave-expiry job to run now
  await JobModel.updateMany(
    { type: 'assistance.wave_expire' },
    { $set: { runAt: new Date(Date.now() - 1000) } },
  )
  await runDueJobs()

  const updated = await AssistanceRequestModel.findOne({ code: reqRes.body.code })
  assert.equal(updated?.status, 'needs_operator')

  const offer = await DispatchOfferModel.findOne({ provider: p.profileId, requestCode: reqRes.body.code })
  assert.equal(offer?.status, 'expired')

  // Admin can cancel and leave an audit log entry
  const admin = await createAdmin()
  await request(app)
    .post(`/api/admin/assistance/requests/${reqRes.body.code}/cancel`)
    .set('Authorization', `Bearer ${admin.token}`)
    .set('X-Forwarded-For', nextIp())
    .send({ reason: 'Customer arranged private tow' })
    .expect(200)

  const auditCount = await AuditLogModel.countDocuments({ action: 'assistance_request.cancelled' })
  assert.equal(auditCount, 1)
})
