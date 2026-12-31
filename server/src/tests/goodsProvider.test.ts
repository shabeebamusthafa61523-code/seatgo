import assert from 'node:assert/strict'
import { before, it } from 'node:test'
import { DriverDocumentModel } from '../models/DriverDocument.js'
import { GoodsVehicleModel } from '../models/GoodsVehicle.js'
import {
  addVehicleWithPapers,
  adminWithCategories,
  approveDocuments,
  approveVehicle,
  book,
  goodsVehicle,
  storedFile,
  submitLicence,
  verifiedProvider,
} from './goodsHelpers.js'
import { LICENCE, signUp, useDatabase, VEHICLE, type Actor } from './helpers.js'

useDatabase()

let admin: Actor
before(async () => {
  admin = await adminWithCategories()
})

const verify = (driver: Actor) =>
  admin.send('patch', `/api/admin/goods/providers/${driver.id}/verification`, { status: 'verified' })

it('a driver registers once, and a passenger cannot', async () => {
  const passenger = await signUp('passenger')
  await passenger.send('post', '/api/driver/goods/profile', {}).expect(403)

  const driver = await signUp('driver')
  await driver.get('/api/driver/goods/profile').expect(404)
  const { body } = await driver
    .send('post', '/api/driver/goods/profile', {
      operatingPlaces: ['kochi', 'kochi'],
      operatingDistricts: ['wayanad'],
      verificationStatus: 'verified',
    })
    .expect(201)
  assert.equal(body.verificationStatus, 'unverified', 'drivers cannot verify themselves')
  assert.deepEqual(body.operatingPlaces, ['kochi'])
  await driver.send('post', '/api/driver/goods/profile', {}).expect(409)
  await driver
    .send('patch', '/api/driver/goods/profile', { operatingDistricts: ['goa'] })
    .expect(400)
})

it('verification needs an area, a licence and a vehicle with papers', async () => {
  const driver = await signUp('driver')
  await driver.send('post', '/api/driver/goods/profile', {}).expect(201)
  const ask = () => driver.send('post', '/api/driver/goods/verification')
  const refuse = async (message: RegExp) => assert.match((await ask().expect(409)).body.message, message)

  await refuse(/where you work/)
  await driver.send('patch', '/api/driver/goods/profile', { operatingPlaces: ['kochi'] }).expect(200)
  await refuse(/licence details/)
  const licenceId = await submitLicence(driver)
  await refuse(/goods vehicle/)
  const { vehicleId, documentIds } = await addVehicleWithPapers(driver)
  await verify(driver).expect(409)
  assert.equal((await ask().expect(200)).body.verificationStatus, 'pending')

  // Every part has to be approved before the provider is.
  await driver.send('put', '/api/driver/goods/availability', { isAvailable: true }).expect(403)
  await verify(driver).expect(409)
  await approveVehicle(admin, driver, vehicleId, 409)
  await approveDocuments(admin, [licenceId, ...documentIds])
  await verify(driver).expect(409)
  await approveVehicle(admin, driver, vehicleId)
  assert.equal((await verify(driver).expect(200)).body.verificationStatus, 'verified')
  await driver.send('put', '/api/driver/goods/availability', { isAvailable: true }).expect(200)
})

it('an admin can refuse a provider with a reason', async () => {
  const { driver } = await verifiedProvider(admin)
  const path = `/api/admin/goods/providers/${driver.id}/verification`
  await admin.send('patch', path, { status: 'rejected' }).expect(400)
  await admin.send('patch', path, { status: 'rejected', reason: 'Papers do not match' }).expect(200)
  await driver.get('/api/driver/goods/requests').expect(403)
})

it('a new licence number ends the goods approval', async () => {
  const { driver } = await verifiedProvider(admin)
  await driver.get('/api/driver/goods/requests').expect(200)
  await driver.send('patch', '/api/driver/profile', { licence: LICENCE() }).expect(200)
  const { body } = await driver.get('/api/driver/goods/profile').expect(200)
  assert.equal(body.verificationStatus, 'unverified')
  await driver.get('/api/driver/goods/requests').expect(403)
})

it('checks vehicle details', async () => {
  const driver = await signUp('driver')
  await driver.send('post', '/api/driver/goods/profile', {}).expect(201)
  const add = (changes: object) => driver.send('post', '/api/driver/goods/vehicles', goodsVehicle(changes))
  await add({ registration: 'nonsense' }).expect(400)
  await add({ maxLoadKg: 0 }).expect(400)
  await add({ category: 'spaceship' }).expect(409)
  await add({ photoIds: [await storedFile(driver, 'profile_photo')] }).expect(404)
  await add({ photoIds: [await storedFile(await signUp('driver'), 'vehicle_photo')] }).expect(404)

  const photo = await storedFile(driver, 'vehicle_photo')
  const { body } = await add({ registration: 'kl-10-ab-77', photoIds: [photo] }).expect(201)
  assert.equal(body.registration, 'KL 10 AB 77')
  assert.equal(body.status, 'pending')
  assert.match(body.photos[0].url, /^https:/)
  await add({ registration: 'KL 10 AB 77' }).expect(409)
  // The photo is in use.
  await driver.send('delete', `/api/uploads/${photo}`).expect(409)
})

it('the admin’s load limit applies to new vehicles', async () => {
  const path = '/api/admin/goods/categories/three-wheeler'
  await admin.send('patch', path, { maxLoadKg: 500 }).expect(200)
  const driver = await signUp('driver')
  await driver.send('post', '/api/driver/goods/profile', {}).expect(201)
  const add = (maxLoadKg: number) =>
    driver.send('post', '/api/driver/goods/vehicles', goodsVehicle({ category: 'three-wheeler', maxLoadKg }))
  await add(501).expect(400)
  await add(500).expect(201)
})

it('changing an approved vehicle needs a new approval, and admins approve what they saw', async () => {
  const { driver, vehicleId } = await verifiedProvider(admin)
  const [vehicle] = (await driver.get('/api/driver/goods/vehicles').expect(200)).body
  const details = {
    category: vehicle.category,
    model: vehicle.model,
    registration: vehicle.registration,
    maxLoadKg: vehicle.maxLoadKg,
  }
  const save = (changes: object) =>
    driver.send('put', `/api/driver/goods/vehicles/${vehicleId}`, { ...details, ...changes })

  assert.equal((await save({}).expect(200)).body.status, 'approved')
  assert.equal((await save({ maxLoadKg: 5000 }).expect(200)).body.status, 'pending')
  await admin
    .send('patch', `/api/admin/goods/vehicles/${vehicleId}`, {
      status: 'approved',
      revision: vehicle.revision,
    })
    .expect(409)
  // A new plate needs a registration document of its own.
  await save({ registration: 'KL 10 ZZ 9' }).expect(200)
  assert.match((await approveVehicle(admin, driver, vehicleId, 409)).body.message, /registration/)
})

it('vehicle papers must be private uploads of the right kind', async () => {
  const driver = await signUp('driver')
  await driver.send('post', '/api/driver/goods/profile', {}).expect(201)
  const { body } = await driver.send('post', '/api/driver/goods/vehicles', goodsVehicle()).expect(201)
  const send = (input: object) =>
    driver.send('post', '/api/driver/goods/documents', { vehicleId: body.id, ...input })
  await send({ kind: 'permit', fileUrl: 'https://files.example.com/a' }).expect(400)
  await send({ kind: 'insurance', fileId: await storedFile(driver, 'insurance') }).expect(400)
  await send({ kind: 'permit', fileId: await storedFile(driver, 'insurance') }).expect(404)
  const permit = await send({ kind: 'permit', fileId: await storedFile(driver, 'permit') }).expect(201)

  const other = await signUp('driver')
  await other.get(`/api/driver/documents/${permit.body.id}/download`).expect(404)
  const link = await driver.get(`/api/driver/documents/${permit.body.id}/download`).expect(200)
  assert.match(link.body.url, /expires_at=/)
})

it('goods papers never count towards passenger verification', async () => {
  const driver = await signUp('driver')
  await driver.send('post', '/api/driver/goods/profile', { operatingPlaces: ['kochi'] }).expect(201)
  await submitLicence(driver)
  const { documentIds } = await addVehicleWithPapers(driver)

  const refused = await driver.send('post', '/api/driver/verification').expect(409)
  assert.match(refused.body.message, /vehicle registration/)
  const { body: listed } = await driver.get('/api/driver/documents').expect(200)
  assert.deepEqual(listed.map(({ kind }: { kind: string }) => kind), ['driving_licence'])
  assert.deepEqual((await driver.get('/api/driver/vehicles').expect(200)).body, [])

  // And a taxi's papers still approve the taxi.
  const { body: taxi } = await driver.send('post', '/api/driver/vehicles', VEHICLE).expect(201)
  const { body: paper } = await driver
    .send('post', '/api/driver/documents', {
      kind: 'vehicle_registration',
      vehicleId: taxi.id,
      fileId: await storedFile(driver, 'vehicle_registration'),
    })
    .expect(201)
  await approveDocuments(admin, [...documentIds, paper.id])
  const { body: vehicles } = await driver.get('/api/driver/vehicles').expect(200)
  assert.equal(vehicles[0].isApproved, true)
})

it('a registration paper cannot be approved after the plate changed', async () => {
  const driver = await signUp('driver')
  await driver.send('post', '/api/driver/goods/profile', {}).expect(201)
  const { vehicleId, documentIds } = await addVehicleWithPapers(driver)
  await driver.send('put', `/api/driver/goods/vehicles/${vehicleId}`, goodsVehicle()).expect(200)
  await admin
    .send('patch', `/api/admin/documents/${documentIds[0]}`, { status: 'approved' })
    .expect(409)
  assert.equal((await DriverDocumentModel.findById(documentIds[0]))?.status, 'pending')
})

it('offers a request only to providers who can take it', async () => {
  const customer = await signUp('passenger')
  const [near, listedTown, far, small, other] = [
    await verifiedProvider(admin),
    await verifiedProvider(admin, { areas: { operatingPlaces: ['perinthalmanna'] } }),
    await verifiedProvider(admin, { areas: { operatingDistricts: ['kannur'] } }),
    await verifiedProvider(admin, { vehicle: { maxLoadKg: 199 } }),
    await verifiedProvider(admin, { vehicle: { category: 'large-truck', maxLoadKg: 9000 } }),
  ]
  const code = await book(customer)
  const sees = async ({ driver }: { driver: Actor }) => {
    const { body } = await driver.get('/api/driver/goods/requests').expect(200)
    const isListed = body.items.some(({ id }: { id: string }) => id === code)
    await driver.get(`/api/driver/goods/requests/${code}`).expect(isListed ? 200 : 404)
    return isListed
  }
  assert.deepEqual(
    [await sees(near), await sees(listedTown), await sees(far), await sees(small), await sees(other)],
    [true, true, false, false, false],
  )

  // Unavailable, suspended or with insurance that ran out.
  await near.driver.send('put', '/api/driver/goods/availability', { isAvailable: false }).expect(200)
  assert.equal((await near.driver.get('/api/driver/goods/requests').expect(200)).body.total, 0)
  await GoodsVehicleModel.updateOne({ _id: listedTown.vehicleId }, { insuredUntil: '2020-01-01' })
  assert.equal(await sees(listedTown), false)
})
