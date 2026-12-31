import assert from 'node:assert/strict'
import { test } from 'node:test'
import request from 'supertest'
import { app, createAdmin, nextIp, signUp, useDatabase } from './helpers.js'
import { AuditLogModel } from '../models/AuditLog.js'
import { JobModel } from '../models/Job.js'
import { RentalBookingModel } from '../models/RentalBooking.js'
import { RentalCalendarSlotModel } from '../models/RentalCalendarSlot.js'
import { RentalOperatorProfileModel } from '../models/RentalOperatorProfile.js'
import { RentalVehicleModel } from '../models/RentalVehicle.js'
import { StoredFileModel } from '../models/StoredFile.js'

useDatabase()

async function setupApprovedRentalVehicle() {
  const admin = await createAdmin()
  await request(app)
    .post('/api/admin/rentals/categories')
    .set('Authorization', `Bearer ${admin.token}`)
    .set('X-Forwarded-For', nextIp())
    .send({
      key: `innova_suv_${Math.floor(Math.random() * 100000)}`,
      name: 'Innova / SUV',
      description: 'Comfortable 7-seater family SUV',
      seats: '6-7',
      isActive: true,
    })

  const { RentalCategoryModel } = await import('../models/RentalCategory.js')
  const cat = await RentalCategoryModel.findOne({ isActive: true }).sort({ createdAt: -1 })
  const categoryKey = cat!.key

  const op = await signUp('passenger', 'Kerala Fleet')
  const opRes = await request(app)
    .post('/api/provider/rentals/profile')
    .set('Authorization', `Bearer ${op.token}`)
    .set('X-Forwarded-For', nextIp())
    .send({
      operatorType: 'business',
      businessName: 'Kerala Fleet Rentals',
      contactName: 'Raju Nair',
      phone: '9847009988',
      address: 'Ernakulam South, Kochi',
      areas: ['Kochi', 'Munnar'],
    })
  assert.equal(opRes.status, 201, JSON.stringify(opRes.body))

  await RentalOperatorProfileModel.updateOne(
    { _id: opRes.body.id },
    { $set: { verificationStatus: 'verified' } },
  )

  const photo = await StoredFileModel.create({
    owner: op.id,
    purpose: 'rental_vehicle_photo',
    visibility: 'public',
    provider: 'cloudinary',
    publicId: `test/rental-${Date.now()}-${Math.random()}`,
    resourceType: 'image',
    deliveryType: 'upload',
    format: 'jpg',
    mimeType: 'image/jpeg',
    bytes: 12000,
    originalName: 'innova.jpg',
    secureUrl: 'https://res.cloudinary.com/demo/image/upload/innova.jpg',
    status: 'active',
  })

  const vehRes = await request(app)
    .post('/api/provider/rentals/vehicles')
    .set('Authorization', `Bearer ${op.token}`)
    .set('X-Forwarded-For', nextIp())
    .send({
      name: 'Toyota Innova Crysta',
      categoryKey,
      registration: `KL07R${Math.floor(1000 + Math.random() * 8999)}`,
      isCommercial: true,
      year: 2023,
      seats: 7,
      luggage: 4,
      hasAc: true,
      transmission: 'automatic',
      fuel: 'diesel',
      hasChauffeur: true,
      photoIds: [photo.id],
    })
  assert.equal(vehRes.status, 201, JSON.stringify(vehRes.body))

  await request(app)
    .put(`/api/provider/rentals/vehicles/${vehRes.body._id}/rates`)
    .set('Authorization', `Bearer ${op.token}`)
    .set('X-Forwarded-For', nextIp())
    .send({ daily: 3500, hourly: 450, deposit: 5000 })
    .expect(200)

  await RentalVehicleModel.updateOne(
    { _id: vehRes.body._id },
    { $set: { status: 'approved' } },
  )

  return { admin, op, categoryKey, operatorId: opRes.body.id as string, vehicleId: vehRes.body._id as string }
}

test('self-drive and private vehicles are hard-blocked', async () => {
  const { op, categoryKey } = await setupApprovedRentalVehicle()
  const badPrivate = await request(app)
    .post('/api/provider/rentals/vehicles')
    .set('Authorization', `Bearer ${op.token}`)
    .set('X-Forwarded-For', nextIp())
    .send({
      name: 'Private Swift',
      categoryKey,
      registration: 'KL07PRV001',
      isCommercial: false,
      year: 2022,
      seats: 5,
      luggage: 2,
      hasAc: true,
      transmission: 'manual',
      fuel: 'petrol',
      hasChauffeur: true,
      photoIds: [],
    })
  assert.equal(badPrivate.status, 400)

  const badSelfDrive = await request(app)
    .post('/api/provider/rentals/vehicles')
    .set('Authorization', `Bearer ${op.token}`)
    .set('X-Forwarded-For', nextIp())
    .send({
      name: 'Self Drive Car',
      categoryKey,
      registration: 'KL07SLF001',
      isCommercial: true,
      year: 2022,
      seats: 5,
      luggage: 2,
      hasAc: true,
      transmission: 'manual',
      fuel: 'petrol',
      hasChauffeur: false,
      photoIds: [],
    })
  assert.equal(badSelfDrive.status, 400)
})

test('concurrent double-booking race allows only one customer and keeps deposit separate', async () => {
  const { admin, op, vehicleId } = await setupApprovedRentalVehicle()
  const c1 = await signUp('passenger', 'Customer One')
  const c2 = await signUp('passenger', 'Customer Two')

  const startsAt = Date.now() + 24 * 3_600_000
  const endsAt = startsAt + 24 * 3_600_000

  const [b1, b2] = await Promise.all([
    request(app)
      .post('/api/rentals/bookings')
      .set('Authorization', `Bearer ${c1.token}`)
      .set('X-Forwarded-For', nextIp())
      .send({
        requestId: 'req-race-001',
        vehicleId,
        pickup: { landmark: 'Kochi Airport' },
        startsAt,
        endsAt,
        passengers: 4,
        termsVersion: 'v1',
      }),
    request(app)
      .post('/api/rentals/bookings')
      .set('Authorization', `Bearer ${c2.token}`)
      .set('X-Forwarded-For', nextIp())
      .send({
        requestId: 'req-race-002',
        vehicleId,
        pickup: { landmark: 'Ernakulam Junction' },
        startsAt,
        endsAt,
        passengers: 4,
        termsVersion: 'v1',
      }),
  ])

  assert.deepEqual([b1.status, b2.status].sort(), [201, 409])
  const winnerRes = b1.status === 201 ? b1 : b2
  const winner = b1.status === 201 ? c1 : c2
  assert.equal(winnerRes.body.rentAmount, 3500)
  assert.equal(winnerRes.body.depositAmount, 5000)

  // Idempotent replay with same requestId returns same booking
  const replay = await request(app)
    .post('/api/rentals/bookings')
    .set('Authorization', `Bearer ${winner.token}`)
    .set('X-Forwarded-For', nextIp())
    .send({
      requestId: b1.status === 201 ? 'req-race-001' : 'req-race-002',
      vehicleId,
      pickup: { landmark: 'Kochi Airport' },
      startsAt,
      endsAt,
      passengers: 4,
      termsVersion: 'v1',
    })
  assert.equal(replay.status, 201)
  assert.equal(replay.body.code, winnerRes.body.code)

  // Operator approves and assigns chauffeur
  const approved = await request(app)
    .post(`/api/provider/rentals/bookings/${winnerRes.body.code}/approve`)
    .set('Authorization', `Bearer ${op.token}`)
    .set('X-Forwarded-For', nextIp())
    .send({ chauffeurName: 'Suresh', chauffeurPhone: '9847223344' })
  assert.equal(approved.status, 200)
  assert.equal(approved.body.status, 'confirmed')
  assert.equal(approved.body.chauffeur.name, 'Suresh')

  // Admin cancels booking -> releases slot + writes audit log
  await request(app)
    .post(`/api/admin/rentals/bookings/${winnerRes.body.code}/cancel`)
    .set('Authorization', `Bearer ${admin.token}`)
    .set('X-Forwarded-For', nextIp())
    .send({ reason: 'Operator maintenance issue' })
    .expect(200)

  const remainingSlots = await RentalCalendarSlotModel.countDocuments({ vehicle: vehicleId })
  assert.equal(remainingSlots, 0)
  const auditCount = await AuditLogModel.countDocuments({ action: 'rental_booking.cancelled' })
  assert.equal(auditCount, 1)
})

test('hold expiry job expires pending_payment bookings and frees calendar slots', async () => {
  const { runDueJobs } = await import('../services/job.service.js')
  const { scheduleHoldExpiry } = await import('../services/rentalConfig.service.js')
  const { vehicleId } = await setupApprovedRentalVehicle()
  const customer = await signUp('passenger', 'Hold Tester')
  const startsAt = Date.now() + 48 * 3_600_000
  const endsAt = startsAt + 12 * 3_600_000

  const res = await request(app)
    .post('/api/rentals/bookings')
    .set('Authorization', `Bearer ${customer.token}`)
    .set('X-Forwarded-For', nextIp())
    .send({
      requestId: 'req-hold-001',
      vehicleId,
      pickup: { landmark: 'Marine Drive Kochi' },
      startsAt,
      endsAt,
      passengers: 3,
      termsVersion: 'v1',
    })
  assert.equal(res.status, 201)

  const booking = await RentalBookingModel.findOneAndUpdate(
    { code: res.body.code },
    { $set: { status: 'pending_payment' } },
    { returnDocument: 'after' },
  )
  await scheduleHoldExpiry(booking!.id, new Date(Date.now() - 1000))
  await JobModel.updateMany(
    { type: 'rental.hold_expire' },
    { $set: { runAt: new Date(Date.now() - 1000) } },
  )
  await runDueJobs()

  const fresh = await RentalBookingModel.findById(booking!._id)
  assert.equal(fresh?.status, 'expired')
  const slots = await RentalCalendarSlotModel.countDocuments({ booking: booking!._id })
  assert.equal(slots, 0)
})
