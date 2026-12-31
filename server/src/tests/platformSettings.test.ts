import assert from 'node:assert/strict'
import { test } from 'node:test'
import request from 'supertest'
import { AuditLogModel } from '../models/AuditLog.js'
import { app, createAdmin, nextIp, signUp, useDatabase } from './helpers.js'

useDatabase()

test('admin settings require admin role', async () => {
  const passenger = await signUp('passenger', 'Regular User')
  await request(app)
    .get('/api/admin/settings')
    .set('X-Forwarded-For', nextIp())
    .expect(401)
  await request(app)
    .get('/api/admin/settings')
    .set('Authorization', `Bearer ${passenger.token}`)
    .set('X-Forwarded-For', nextIp())
    .expect(403)
})

test('admin reads defaults, updates settings, validates input, and writes audit log', async () => {
  const admin = await createAdmin()

  const initial = await request(app)
    .get('/api/admin/settings')
    .set('Authorization', `Bearer ${admin.token}`)
    .set('X-Forwarded-For', nextIp())
    .expect(200)

  assert.equal(initial.body.services.rides, true)
  assert.equal(initial.body.services.rental, true)
  assert.equal(initial.body.maintenance.enabled, false)

  // Invalid email rejected
  await request(app)
    .patch('/api/admin/settings')
    .set('Authorization', `Bearer ${admin.token}`)
    .set('X-Forwarded-For', nextIp())
    .send({ support: { email: 'not-an-email' } })
    .expect(400)

  // Maintenance enabled without message rejected
  await request(app)
    .patch('/api/admin/settings')
    .set('Authorization', `Bearer ${admin.token}`)
    .set('X-Forwarded-For', nextIp())
    .send({ maintenance: { enabled: true, message: '' } })
    .expect(400)

  const updated = await request(app)
    .patch('/api/admin/settings')
    .set('Authorization', `Bearer ${admin.token}`)
    .set('X-Forwarded-For', nextIp())
    .send({
      services: { goods: false },
      maintenance: { enabled: true, message: 'Scheduled upgrade in progress' },
      support: { phone: '+91 9876543210', email: 'help@seatgo.in' },
    })
    .expect(200)

  assert.equal(updated.body.services.goods, false)
  assert.equal(updated.body.services.rides, true)
  assert.equal(updated.body.maintenance.enabled, true)
  assert.equal(updated.body.maintenance.message, 'Scheduled upgrade in progress')
  assert.equal(updated.body.support.email, 'help@seatgo.in')

  const auditCount = await AuditLogModel.countDocuments({ action: 'platform_settings.updated' })
  assert.equal(auditCount, 1)
})
