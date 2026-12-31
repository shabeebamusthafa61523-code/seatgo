import { randomUUID } from 'node:crypto'
import { StoredFileModel, PRIVATE_PURPOSES, type FilePurpose } from '../models/StoredFile.js'
import { addStartingCategories } from '../services/goodsPricing.service.js'
import { createAdmin, LICENCE, signUp, type Actor } from './helpers.js'

/** Test rates only. The app has none until an admin sets them. */
export const RATES = {
  pricing: { baseFare: 500, includedKm: 10, perKm: 20, minimumFare: 800 },
  loadingCharge: 150,
  unloadingCharge: 100,
}
/** Perinthalmanna to Kozhikode is 66 km: 500 + 56 x 20. */
export const VEHICLE_FARE = 1620

export async function setUpCategories(admin: Actor): Promise<void> {
  await addStartingCategories()
  await admin.send('patch', '/api/admin/goods/categories/mini-truck', RATES).expect(200)
}

export async function adminWithCategories(): Promise<Actor> {
  const admin = await createAdmin()
  await setUpCategories(admin)
  return admin
}

/** The record that a finished upload leaves behind. */
export async function storedFile(owner: Actor, purpose: FilePurpose): Promise<string> {
  const isPrivate = PRIVATE_PURPOSES.has(purpose)
  const publicId = `seatgo/${isPrivate ? 'private' : 'public'}/${purpose}/${owner.id}/${randomUUID()}`
  const file = await StoredFileModel.create({
    owner: owner.id,
    purpose,
    visibility: isPrivate ? 'private' : 'public',
    publicId,
    resourceType: 'image',
    deliveryType: isPrivate ? 'authenticated' : 'upload',
    format: 'jpg',
    mimeType: 'image/jpeg',
    bytes: 1234,
    originalName: 'photo.jpg',
    secureUrl: isPrivate ? undefined : `https://res.cloudinary.com/test-cloud/${publicId}.jpg`,
  })
  return file.id as string
}

let plate = 1000
export const goodsVehicle = (changes: object = {}) => ({
  category: 'mini-truck',
  model: 'Tata Ace Gold',
  registration: `KL 10 G ${plate++}`,
  maxLoadKg: 750,
  ...changes,
})

/** Adds a vehicle and its papers. The papers still have to be approved. */
export async function addVehicleWithPapers(driver: Actor, changes: object = {}) {
  const { body } = await driver
    .send('post', '/api/driver/goods/vehicles', goodsVehicle(changes))
    .expect(201)
  const vehicleId = (body as { id: string }).id
  const documentIds: string[] = []
  for (const input of [
    { kind: 'vehicle_registration' as const },
    { kind: 'insurance' as const, expiresOn: '2040-01-01' },
  ]) {
    const fileId = await storedFile(driver, input.kind)
    const res = await driver
      .send('post', '/api/driver/goods/documents', { ...input, vehicleId, fileId })
      .expect(201)
    documentIds.push((res.body as { id: string }).id)
  }
  return { vehicleId, documentIds }
}

export async function approveVehicle(admin: Actor, driver: Actor, vehicleId: string, status = 200) {
  const { body } = await driver.get('/api/driver/goods/vehicles').expect(200)
  const { revision } = (body as { id: string; revision: number }[]).find(({ id }) => id === vehicleId)!
  return admin
    .send('patch', `/api/admin/goods/vehicles/${vehicleId}`, { status: 'approved', revision })
    .expect(status)
}

export async function approveDocuments(admin: Actor, ids: string[]): Promise<void> {
  for (const id of ids) {
    await admin.send('patch', `/api/admin/documents/${id}`, { status: 'approved' }).expect(200)
  }
}

export async function submitLicence(driver: Actor): Promise<string> {
  await driver.send('patch', '/api/driver/profile', { licence: LICENCE() }).expect(200)
  const { body } = await driver
    .send('post', '/api/driver/documents', {
      kind: 'driving_licence',
      fileId: await storedFile(driver, 'driving_licence'),
    })
    .expect(201)
  return (body as { id: string }).id
}

/** Takes a goods provider through the real verification steps. */
export async function verifiedProvider(
  admin: Actor,
  { name, vehicle, areas = { operatingDistricts: ['malappuram'] } }: { name?: string; vehicle?: object; areas?: object } = {},
) {
  const driver = await signUp('driver', name)
  await driver.send('post', '/api/driver/goods/profile', areas).expect(201)
  const licenceId = await submitLicence(driver)
  const { vehicleId, documentIds } = await addVehicleWithPapers(driver, vehicle)
  await driver.send('post', '/api/driver/goods/verification').expect(200)
  await approveDocuments(admin, [licenceId, ...documentIds])
  await approveVehicle(admin, driver, vehicleId)
  await admin
    .send('patch', `/api/admin/goods/providers/${driver.id}/verification`, { status: 'verified' })
    .expect(200)
  await driver.send('put', '/api/driver/goods/availability', { isAvailable: true }).expect(200)
  return { driver, vehicleId }
}

export const goodsBooking = (changes: object = {}) => ({
  pickup: { place: 'perinthalmanna', address: '12 Market Road, near the bridge' },
  delivery: { place: 'kozhikode', address: '7 Beach Road, second floor' },
  timing: { type: 'immediate' },
  goods: { type: 'furniture', description: 'A sofa and two chairs', weightKg: 200, itemCount: 3 },
  vehicleCategory: 'mini-truck',
  loadingAssistance: false,
  unloadingAssistance: false,
  pricingMode: 'quote',
  ...changes,
})

export const fixedBooking = (changes: object = {}) =>
  goodsBooking({ pricingMode: 'fixed', expectedTotal: VEHICLE_FARE, ...changes })

export async function book(customer: Actor, input: object = goodsBooking()): Promise<string> {
  const { body } = await customer.send('post', '/api/goods/bookings', input).expect(201)
  return (body as { id: string }).id
}

export async function quote(driver: Actor, code: string, vehicleId: string, changes: object = {}) {
  const { body } = await driver
    .send('post', `/api/driver/goods/requests/${code}/quote`, {
      vehicleId,
      vehicleFare: 1500,
      ...changes,
    })
    .expect(201)
  return (body as { id: string }).id
}

export async function advance(driver: Actor, code: string, ...statuses: string[]): Promise<void> {
  for (const status of statuses) {
    if (status === 'delivered') {
      const photoIds = [await storedFile(driver, 'delivery_proof')]
      await driver.send('post', `/api/driver/goods/jobs/${code}/proof`, { photoIds }).expect(200)
    }
    await driver.send('post', `/api/driver/goods/jobs/${code}/status`, { status }).expect(200)
  }
}
