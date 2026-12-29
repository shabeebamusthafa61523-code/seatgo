import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import request from 'supertest'
import { AuditLogModel } from '../models/AuditLog.js'
import { StoredFileModel } from '../models/StoredFile.js'
import { detectFileSignature, sanitizeFileName } from '../utils/fileSignature.js'
import { app, createAdmin, LICENCE, signUp, useDatabase, VEHICLE } from './helpers.js'

useDatabase()

describe('file signature validation', () => {
  it('detects JPEG, PNG, WebP and PDF magic bytes', () => {
    assert.deepEqual(detectFileSignature(Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00])), {
      mimeType: 'image/jpeg',
      format: 'jpg',
      resourceType: 'image',
    })
    assert.deepEqual(
      detectFileSignature(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00])),
      { mimeType: 'image/png', format: 'png', resourceType: 'image' },
    )
    const webp = Buffer.alloc(12)
    webp.write('RIFF', 0, 'ascii')
    webp.write('WEBP', 8, 'ascii')
    assert.deepEqual(detectFileSignature(webp), {
      mimeType: 'image/webp',
      format: 'webp',
      resourceType: 'image',
    })
    assert.deepEqual(detectFileSignature(Buffer.from('%PDF-1.4\n%test')), {
      mimeType: 'application/pdf',
      format: 'pdf',
      resourceType: 'raw',
    })
  })

  it('rejects spoofed HTML, SVG or executable bytes', () => {
    assert.equal(detectFileSignature(Buffer.from('<html><script>alert(1)</script></html>')), null)
    assert.equal(detectFileSignature(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg">')), null)
    assert.equal(detectFileSignature(Buffer.from([0x4d, 0x5a, 0x90, 0x00])), null)
    assert.equal(detectFileSignature(Buffer.alloc(0)), null)
  })

  it('sanitizes filenames safely', () => {
    assert.equal(sanitizeFileName('../../etc/passwd'), '.._.._etc_passwd')
    assert.equal(sanitizeFileName('my licence (1).pdf'), 'my licence 1.pdf')
  })
})

describe('Cloudinary signed uploads and access control', () => {
  it('blocks unauthenticated users and passengers from signing uploads', async () => {
    await request(app)
      .post('/api/uploads/sign')
      .send({
        purpose: 'profile_photo',
        mimeType: 'image/jpeg',
        bytes: 1024,
        fileName: 'avatar.jpg',
      })
      .expect(401)

    const passenger = await signUp('passenger')
    await passenger
      .send('post', '/api/uploads/sign', {
        purpose: 'profile_photo',
        mimeType: 'image/jpeg',
        bytes: 1024,
        fileName: 'avatar.jpg',
      })
      .expect(403)
  })

  it('returns signed upload params without leaking the API secret', async () => {
    const driver = await signUp('driver')

    const photoRes = await driver
      .send('post', '/api/uploads/sign', {
        purpose: 'profile_photo',
        mimeType: 'image/jpeg',
        bytes: 50_000,
        fileName: 'avatar.jpg',
      })
      .expect(200)

    const photoBody = photoRes.body as Record<string, unknown>
    assert.equal(photoBody.visibility, 'public')
    assert.equal(photoBody.type, 'upload')
    assert.equal(photoBody.resourceType, 'image')
    assert.equal(typeof photoBody.signature, 'string')
    assert.equal(photoBody.cloudName, 'test-cloud')
    assert.ok(!JSON.stringify(photoBody).includes('test-secret-never-exposed-to-client'))
    assert.ok(!('apiSecret' in photoBody))

    const docRes = await driver
      .send('post', '/api/uploads/sign', {
        purpose: 'driving_licence',
        mimeType: 'application/pdf',
        bytes: 200_000,
        fileName: 'licence.pdf',
      })
      .expect(200)

    const docBody = docRes.body as Record<string, unknown>
    assert.equal(docBody.visibility, 'private')
    assert.equal(docBody.type, 'authenticated')
    assert.equal(docBody.resourceType, 'raw')
    assert.ok(String(docBody.folder).startsWith(`seatgo/private/driving_licence/${driver.id}`))
  })

  it('enforces allowed types and file size limits', async () => {
    const driver = await signUp('driver')

    // PDF rejected for photos
    await driver
      .send('post', '/api/uploads/sign', {
        purpose: 'profile_photo',
        mimeType: 'application/pdf',
        bytes: 1024,
        fileName: 'bad.pdf',
      })
      .expect(400)

    // Over 5 MB rejected for photos
    await driver
      .send('post', '/api/uploads/sign', {
        purpose: 'vehicle_photo',
        mimeType: 'image/png',
        bytes: 5 * 1024 * 1024 + 1,
        fileName: 'huge.png',
      })
      .expect(400)

    // Over 10 MB rejected for documents
    await driver
      .send('post', '/api/uploads/sign', {
        purpose: 'insurance',
        mimeType: 'application/pdf',
        bytes: 10 * 1024 * 1024 + 1,
        fileName: 'huge.pdf',
      })
      .expect(400)
  })

  it('rejects finalizing uploads outside the driver folder', async () => {
    const driverA = await signUp('driver')
    const driverB = await signUp('driver')

    await driverB
      .send('post', '/api/uploads/finalize', {
        purpose: 'driving_licence',
        publicId: `seatgo/private/driving_licence/${driverA.id}/fake-id`,
        resourceType: 'raw',
        fileName: 'licence.pdf',
      })
      .expect(403)
  })

  it('enforces driver ownership and logs admin document access', async () => {
    const admin = await createAdmin()
    const driver = await signUp('driver', 'Doc Driver')
    const otherDriver = await signUp('driver', 'Other Driver')

    await driver.send('patch', '/api/driver/profile', { licence: LICENCE() }).expect(200)
    await driver.send('post', '/api/driver/vehicles', VEHICLE).expect(201)

    const stored = await StoredFileModel.create({
      owner: driver.id,
      purpose: 'driving_licence',
      visibility: 'private',
      provider: 'cloudinary',
      publicId: `seatgo/private/driving_licence/${driver.id}/sample-doc`,
      resourceType: 'raw',
      deliveryType: 'authenticated',
      format: 'pdf',
      mimeType: 'application/pdf',
      bytes: 1234,
      originalName: 'licence.pdf',
      status: 'active',
      retentionDays: 365,
      retainUntil: new Date(Date.now() + 365 * 86_400_000),
    })

    const submitRes = await driver
      .send('post', '/api/driver/documents', {
        kind: 'driving_licence',
        fileId: stored.id as string,
      })
      .expect(201)

    const docBody = submitRes.body as { id: string; fileUrl: string; fileId: string }
    assert.equal(docBody.fileId, stored.id)
    assert.equal(docBody.fileUrl, `/api/driver/documents/${docBody.id}/download`)

    // Another driver cannot download the file or document
    await otherDriver.get(`/api/uploads/${stored.id}/download`).expect(404)
    await otherDriver.get(`/api/driver/documents/${docBody.id}/download`).expect(404)

    // Owner driver gets a temporary signed download URL
    const ownerDl = await driver.get(`/api/driver/documents/${docBody.id}/download`).expect(200)
    const ownerDlBody = ownerDl.body as { url: string; expiresAt: number }
    assert.ok(ownerDlBody.url.includes('cloudinary.com'))
    assert.ok(ownerDlBody.expiresAt > Date.now())

    // Admin gets a temporary signed download URL AND an audit log is recorded
    const adminDl = await admin.get(`/api/admin/documents/${docBody.id}/download`).expect(200)
    const adminDlBody = adminDl.body as { url: string; expiresAt: number }
    assert.ok(adminDlBody.url.includes('cloudinary.com'))
    assert.ok(adminDlBody.expiresAt > Date.now())

    const audit = await AuditLogModel.findOne({
      admin: admin.id,
      action: 'document.accessed',
      target: driver.id,
    }).lean()
    assert.ok(audit, 'Expected document.accessed audit entry to be created')

    // Regression: driver cannot delete a StoredFile still referenced by a submitted document
    await driver.send('delete', `/api/uploads/${stored.id}`).expect(409)

    // Regression: invalid ?purpose= query parameter returns 400
    await driver.get('/api/uploads?purpose=invalid_purpose').expect(400)

    // Regression: cannot attach an insurance StoredFile to a driving_licence DriverDocument
    const insuranceFile = await StoredFileModel.create({
      owner: driver.id,
      purpose: 'insurance',
      visibility: 'private',
      provider: 'cloudinary',
      publicId: `seatgo/private/insurance/${driver.id}/wrong-purpose`,
      resourceType: 'raw',
      deliveryType: 'authenticated',
      format: 'pdf',
      mimeType: 'application/pdf',
      bytes: 1234,
      originalName: 'insurance.pdf',
      status: 'active',
      retentionDays: 365,
      retainUntil: new Date(Date.now() + 365 * 86_400_000),
    })
    await driver
      .send('post', '/api/driver/documents', {
        kind: 'driving_licence',
        fileId: insuranceFile.id as string,
      })
      .expect(404)
  })
})
