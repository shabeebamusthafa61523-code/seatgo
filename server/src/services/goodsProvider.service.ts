import type { ClientSession, Types } from 'mongoose'
import { PLACE_DISTRICTS, type District } from '../data/goods.js'
import type { PlaceId } from '../data/places.js'
import { DriverDocumentModel, type DriverDocumentDocument } from '../models/DriverDocument.js'
import { DriverProfileModel, type Licence } from '../models/DriverProfile.js'
import { GoodsBookingModel, type GoodsBookingDocument } from '../models/GoodsBooking.js'
import {
  GoodsProviderProfileModel,
  type GoodsProviderProfileDocument,
} from '../models/GoodsProviderProfile.js'
import { GoodsVehicleModel, type GoodsVehicleDocument } from '../models/GoodsVehicle.js'
import { StoredFileModel } from '../models/StoredFile.js'
import { UserModel } from '../models/User.js'
import { AppError } from '../utils/AppError.js'
import { today } from '../utils/time.js'
import { inTransaction } from '../utils/transaction.js'
import type {
  GoodsDocumentInput,
  GoodsVehicleInput,
  ProviderInput,
} from '../validators/goods.validators.js'
import { assertOwnFiles } from './file.service.js'
import { assertLoad, findActiveCategory } from './goodsPricing.service.js'
import { JOB_STATUSES } from './goodsStatus.js'
import { notify } from './notification.service.js'
import { getDriver } from './profile.service.js'
import { toDocumentView } from './verification.service.js'

type Session = ClientSession | null
type Id = string | Types.ObjectId

/* Profile */

async function findLicence(driver: Id, session: Session = null): Promise<Licence | undefined> {
  const profile = await DriverProfileModel.findOne({ user: driver }).select('licence').session(session)
  return profile?.licence
}

/** An approval covers one licence, so a different number on the driver profile ends it. */
const hasCheckedLicence = (profile: GoodsProviderProfileDocument, licence: Licence | undefined) =>
  profile.verificationStatus === 'verified' && profile.verifiedLicence === licence?.number

export async function findProvider(driver: string, session: Session = null) {
  const profile = await GoodsProviderProfileModel.findOne({ user: driver }).session(session)
  if (!profile) throw new AppError(404, 'Register as a goods transport provider first')
  return profile
}

export async function getProvider(driver: string) {
  const [profile, account] = await Promise.all([findProvider(driver), getDriver(driver)])
  const licenceChanged =
    profile.verificationStatus === 'verified' &&
    !hasCheckedLicence(profile, account.licence ?? undefined)
  return {
    id: driver,
    name: account.name,
    phone: account.phone,
    photoUrl: account.photoUrl,
    licence: account.licence,
    operatingPlaces: profile.operatingPlaces,
    operatingDistricts: profile.operatingDistricts,
    isAvailable: profile.isAvailable,
    verificationStatus: licenceChanged ? ('unverified' as const) : profile.verificationStatus,
    verificationNote: licenceChanged
      ? 'Your licence number changed. Submit it for verification again.'
      : profile.verificationNote,
    isSuspended: profile.isSuspended,
    suspensionReason: profile.suspensionReason,
    jobsCompleted: profile.jobsCompleted,
  }
}

export async function registerProvider(driver: string, input: ProviderInput) {
  if (await GoodsProviderProfileModel.exists({ user: driver })) {
    throw new AppError(409, 'You are already registered for goods transport')
  }
  await GoodsProviderProfileModel.create({ ...input, user: driver })
  return getProvider(driver)
}

export async function updateProvider(driver: string, input: ProviderInput) {
  const profile = await findProvider(driver)
  profile.set(input)
  await profile.save()
  return getProvider(driver)
}

export async function setAvailability(driver: string, isAvailable: boolean) {
  if (isAvailable) await requireProvider(driver)
  await GoodsProviderProfileModel.updateOne({ user: driver }, { isAvailable })
  return getProvider(driver)
}

/** Puts a provider in the queue for review. It does not verify anyone. */
export async function requestVerification(driver: string) {
  const [profile, licence, view] = await Promise.all([
    findProvider(driver),
    findLicence(driver),
    getProvider(driver),
  ])
  if (profile.isSuspended) throw new AppError(403, 'Your goods transport account is suspended')
  if (view.verificationStatus === 'verified') throw new AppError(409, 'You are already verified')
  if (!profile.operatingPlaces.length && !profile.operatingDistricts.length) {
    throw new AppError(409, 'Choose where you work first')
  }
  await assertLicenceDocument(driver, licence, ['approved', 'pending'])
  if (!(await hasVehicleWithPapers(driver))) {
    throw new AppError(409, 'Add a goods vehicle with its registration and insurance documents')
  }
  profile.set({ verificationStatus: 'pending', verificationNote: undefined })
  await profile.save()
  const admins = await UserModel.find({ roles: 'admin', status: 'active' }).select('_id')
  await notify(
    admins.map(({ _id }) => ({
      user: _id,
      kind: 'goods' as const,
      title: 'Goods provider waiting for verification',
      body: `${view.name} sent their goods transport documents.`,
      link: `/admin/goods/providers/${driver}`,
    })),
  )
  return getProvider(driver)
}

export async function assertLicenceDocument(
  driver: string,
  licence: Licence | undefined,
  statuses: ('approved' | 'pending')[],
  session: Session = null,
) {
  if (!licence) throw new AppError(409, 'Add your licence details first')
  if (licence.expiresOn < today()) throw new AppError(409, 'This driving licence has expired')
  const document = await DriverDocumentModel.exists({
    driver,
    kind: 'driving_licence',
    documentNumber: licence.number,
    status: { $in: statuses },
  }).session(session)
  if (!document) throw new AppError(409, 'A driving licence document is needed')
}

async function hasVehicleWithPapers(driver: string): Promise<boolean> {
  const [vehicles, documents] = await Promise.all([
    GoodsVehicleModel.find({ driver }),
    DriverDocumentModel.find({
      driver,
      goodsVehicle: { $ne: null },
      status: { $in: ['approved', 'pending'] },
    }),
  ])
  return vehicles.some((vehicle) => {
    const own = documents.filter(({ goodsVehicle }) => goodsVehicle?.equals(vehicle._id))
    return (
      own.some(
        ({ kind, documentNumber }) =>
          kind === 'vehicle_registration' && documentNumber === vehicle.registration,
      ) && own.some(({ kind }) => kind === 'insurance')
    )
  })
}

/* Who may work */

/** Of these drivers, the ones who may take goods jobs today. */
export async function findEligibleProviders(ids: Id[], session: Session = null) {
  const profiles = await GoodsProviderProfileModel.find({
    user: { $in: ids },
    verificationStatus: 'verified',
    isSuspended: false,
  }).session(session)
  const users = profiles.map(({ user }) => user)
  const active = await UserModel.find({ _id: { $in: users }, status: 'active' })
    .select('_id')
    .session(session)
  const drivers = await DriverProfileModel.find({ user: { $in: users } })
    .select('user licence')
    .session(session)
  const eligible = profiles.filter((profile) => {
    const licence = drivers.find(({ user }) => user.equals(profile.user))?.licence
    return (
      active.some(({ _id }) => _id.equals(profile.user)) &&
      hasCheckedLicence(profile, licence) &&
      licence!.expiresOn >= today()
    )
  })
  return new Map(eligible.map((profile) => [profile.user.toString(), profile]))
}

/** Refuses anyone who is not a verified goods transport provider in good standing. */
export async function requireProvider(driver: string, session: Session = null) {
  const provider = (await findEligibleProviders([driver], session)).get(driver)
  if (!provider) {
    const { isSuspended } = await findProvider(driver, session)
    throw new AppError(
      403,
      isSuspended
        ? 'Your goods transport account is suspended'
        : 'Only verified goods transport providers can do this',
    )
  }
  return provider
}

/**
 * Commits a driver and vehicle to a booking. Both are written to, so a suspension or a change of
 * vehicle at the same moment conflicts with it instead of being missed.
 */
export async function claimProviderAndVehicle(
  driver: string,
  vehicleId: Id,
  booking: GoodsBookingDocument,
  session: ClientSession,
) {
  await requireProvider(driver, session)
  await GoodsProviderProfileModel.updateOne({ user: driver }, { $inc: { revision: 1 } }, { session })
  const vehicle = await requireSuitableVehicle(driver, vehicleId, booking, session)
  await GoodsVehicleModel.updateOne({ _id: vehicle._id }, { $inc: { revision: 1 } }, { session })
  return {
    driver: vehicle.driver,
    vehicle: vehicle._id,
    vehicleSnapshot: {
      model: vehicle.vehicleModel,
      registration: vehicle.registration,
      maxLoadKg: vehicle.maxLoadKg,
    },
  }
}

export async function requireSuitableVehicle(
  driver: string,
  vehicleId: Id,
  booking: GoodsBookingDocument,
  session: Session = null,
): Promise<GoodsVehicleDocument> {
  const vehicle = await GoodsVehicleModel.findOne({ _id: vehicleId, driver }).session(session)
  if (!vehicle) throw new AppError(404, 'Vehicle not found')
  if (vehicle.status !== 'approved') throw new AppError(409, 'This vehicle is not approved')
  if (!vehicle.insuredUntil || vehicle.insuredUntil < today()) {
    throw new AppError(409, 'The insurance of this vehicle has ended')
  }
  if (vehicle.category !== booking.vehicleCategory.key) {
    throw new AppError(409, `The customer asked for: ${booking.vehicleCategory.name}`)
  }
  if (vehicle.maxLoadKg < booking.goods.weightKg) {
    throw new AppError(409, `This vehicle cannot carry ${booking.goods.weightKg} kg`)
  }
  return vehicle
}

export const listUsableVehicles = (driver: string, session: Session = null) =>
  GoodsVehicleModel.find({ driver, status: 'approved', insuredUntil: { $gte: today() } }).session(
    session,
  )

/** Whether anyone available works around the pickup with a vehicle that can carry the load. */
export async function hasAvailableDriver(options: {
  category: string
  weightKg: number
  place?: PlaceId
  district?: District
}): Promise<boolean> {
  const { category, weightKg, place } = options
  const district = place ? PLACE_DISTRICTS[place] : options.district
  const drivers = await GoodsVehicleModel.distinct('driver', {
    category,
    status: 'approved',
    maxLoadKg: { $gte: weightKg },
    insuredUntil: { $gte: today() },
  })
  const nearby = await GoodsProviderProfileModel.find({
    user: { $in: drivers },
    isAvailable: true,
    $or: [{ operatingDistricts: district }, ...(place ? [{ operatingPlaces: place }] : [])],
  }).select('user')
  return (await findEligibleProviders(nearby.map(({ user }) => user))).size > 0
}

/* Vehicles */

/** Addresses of public vehicle photos, by file ID. */
export async function getPhotoUrls(ids: Types.ObjectId[]) {
  const files = await StoredFileModel.find({
    _id: { $in: ids },
    status: 'active',
    visibility: 'public',
  }).select('secureUrl')
  return new Map(files.map((file) => [file.id as string, file.secureUrl]))
}

export async function toGoodsVehicleViews(vehicles: GoodsVehicleDocument[]) {
  const urls = await getPhotoUrls(vehicles.flatMap(({ photos }) => photos))
  return vehicles.map((vehicle) => ({
    id: vehicle.id as string,
    category: vehicle.category,
    model: vehicle.vehicleModel,
    registration: vehicle.registration,
    maxLoadKg: vehicle.maxLoadKg,
    photos: vehicle.photos.map((id) => ({ id: id.toString(), url: urls.get(id.toString()) })),
    status: vehicle.status,
    rejectionReason: vehicle.rejectionReason,
    insuredUntil: vehicle.insuredUntil,
    revision: vehicle.revision,
  }))
}

export async function listGoodsVehicles(driver: string) {
  return toGoodsVehicleViews(await GoodsVehicleModel.find({ driver }).sort({ createdAt: 1 }))
}

async function toVehicleFields(driver: string, { model, photoIds, ...input }: GoodsVehicleInput) {
  const category = await findActiveCategory(input.category)
  assertLoad(category, input.maxLoadKg, 'maxLoadKg')
  await assertOwnFiles(driver, photoIds, 'vehicle_photo')
  return { ...input, vehicleModel: model, photos: photoIds }
}

const DUPLICATE_PLATE = 'You have already added a vehicle with this registration number.'

export async function addGoodsVehicle(driver: string, input: GoodsVehicleInput) {
  await findProvider(driver)
  const fields = await toVehicleFields(driver, input)
  if (await GoodsVehicleModel.exists({ driver, registration: input.registration })) {
    throw new AppError(409, DUPLICATE_PLATE)
  }
  const [view] = await toGoodsVehicleViews([await GoodsVehicleModel.create({ ...fields, driver })])
  return view!
}

async function findUnusedVehicle(driver: string, id: string, session: ClientSession) {
  const vehicle = await GoodsVehicleModel.findOne({ _id: id, driver }).session(session)
  if (!vehicle) throw new AppError(404, 'Vehicle not found')
  const job = await GoodsBookingModel.exists({
    vehicle: vehicle._id,
    status: { $in: JOB_STATUSES },
  }).session(session)
  if (job) throw new AppError(409, 'A current job uses this vehicle. Finish it first.')
  return vehicle
}

export async function updateGoodsVehicle(driver: string, id: string, input: GoodsVehicleInput) {
  const fields = await toVehicleFields(driver, input)
  const vehicle = await inTransaction(async (session) => {
    const vehicle = await findUnusedVehicle(driver, id, session)
    const duplicate = await GoodsVehicleModel.exists({
      driver,
      registration: input.registration,
      _id: { $ne: id },
    }).session(session)
    if (duplicate) throw new AppError(409, DUPLICATE_PLATE)

    // An approval covers these details. Photos can change without a new one.
    const needsReview =
      vehicle.status === 'rejected' ||
      vehicle.registration !== fields.registration ||
      vehicle.category !== fields.category ||
      vehicle.maxLoadKg !== fields.maxLoadKg ||
      vehicle.vehicleModel !== fields.vehicleModel
    vehicle.set(fields)
    vehicle.revision += 1
    if (needsReview) {
      vehicle.set({ status: 'pending', rejectionReason: undefined, insuredUntil: undefined })
    }
    await vehicle.save({ session })
    return vehicle
  })
  const [view] = await toGoodsVehicleViews([vehicle])
  return view!
}

/** Finished jobs keep their own copy of the details. Documents stay as a record of the checks. */
export async function deleteGoodsVehicle(driver: string, id: string): Promise<void> {
  await inTransaction(async (session) => {
    const vehicle = await findUnusedVehicle(driver, id, session)
    await vehicle.deleteOne({ session })
  })
}

/* Documents */

const toGoodsDocumentView = (document: DriverDocumentDocument) => ({
  ...toDocumentView(document),
  goodsVehicleId: document.goodsVehicle?.toString(),
})

export async function listGoodsDocuments(driver: string) {
  // The licence belongs to the driver, so it counts for goods and passengers alike.
  const documents = await DriverDocumentModel.find({
    driver,
    $or: [{ goodsVehicle: { $ne: null } }, { kind: 'driving_licence' }],
  }).sort({ createdAt: -1 })
  return documents.map(toGoodsDocumentView)
}

export async function submitGoodsDocument(
  driver: string,
  { vehicleId, fileId, ...input }: GoodsDocumentInput,
) {
  const [vehicle, file] = await Promise.all([
    GoodsVehicleModel.findOne({ _id: vehicleId, driver }),
    StoredFileModel.findOne({
      _id: fileId,
      owner: driver,
      purpose: input.kind,
      visibility: 'private',
      status: 'active',
    }),
  ])
  if (!vehicle) throw new AppError(404, 'Vehicle not found')
  if (!file) throw new AppError(404, 'Uploaded document file not found for this document type')
  const document = await DriverDocumentModel.create({
    ...input,
    // The number comes from the vehicle, so both always describe the same thing.
    ...(input.kind === 'vehicle_registration' && { documentNumber: vehicle.registration }),
    driver,
    goodsVehicle: vehicle._id,
    file: file._id,
    fileUrl: `cloudinary:${file.publicId}`,
  })
  return toGoodsDocumentView(document)
}
