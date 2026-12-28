import {
  DriverDocumentModel,
  type DriverDocument,
  type DriverDocumentDocument,
} from '../models/DriverDocument.js'
import { DriverProfileModel, type DriverProfileDocument } from '../models/DriverProfile.js'
import { VehicleModel } from '../models/Vehicle.js'
import { AppError } from '../utils/AppError.js'
import { today } from '../utils/time.js'
import type { ReviewDocumentInput, ReviewDriverInput } from '../validators/admin.validators.js'
import type { DocumentInput } from '../validators/driver.validators.js'
import { notify } from './notification.service.js'
import { findDriver, getDriver } from './profile.service.js'
import { findVehicle } from './vehicle.service.js'

export function toDocumentView(document: DriverDocumentDocument) {
  return {
    id: document.id as string,
    kind: document.kind,
    vehicleId: document.vehicle?.toString(),
    documentNumber: document.documentNumber,
    expiresOn: document.expiresOn,
    fileUrl: document.fileUrl,
    status: document.status,
    rejectionReason: document.rejectionReason,
    submittedAt: document.createdAt.getTime(),
  }
}

export async function listDocuments(driver: string) {
  const documents = await DriverDocumentModel.find({ driver }).sort({ createdAt: -1 })
  return documents.map(toDocumentView)
}

function findLicence(profile: DriverProfileDocument) {
  const { licence } = profile
  if (!licence) throw new AppError(409, 'Add your licence details first')
  if (licence.expiresOn < today()) throw new AppError(409, 'This driving licence has expired')
  return licence
}

export async function submitDocument(driver: string, { vehicleId, ...input }: DocumentInput) {
  const fields: Partial<DriverDocument> = { ...input }

  // Licence and registration numbers come from the profile, so both always describe the same thing.
  if (input.kind === 'driving_licence') {
    const licence = findLicence(await findDriver(driver))
    fields.documentNumber = licence.number
    fields.expiresOn = licence.expiresOn
  } else if (vehicleId) {
    const vehicle = await findVehicle(driver, vehicleId)
    fields.vehicle = vehicle._id
    if (input.kind === 'vehicle_registration') fields.documentNumber = vehicle.registration
  }

  return toDocumentView(await DriverDocumentModel.create({ ...fields, driver }))
}

/** Checks that the documents exist. With onlyApproved, that an admin has accepted them too. */
async function assertDocuments(profile: DriverProfileDocument, onlyApproved: boolean) {
  const driver = profile.user
  const licence = findLicence(profile)
  const status = { $in: onlyApproved ? ['approved' as const] : ['approved' as const, 'pending' as const] }

  const licenceDocument = await DriverDocumentModel.exists({
    driver,
    status,
    kind: 'driving_licence',
    documentNumber: licence.number,
  })
  if (!licenceDocument) throw new AppError(409, 'A driving licence document is needed')

  const vehicleReady = onlyApproved
    ? await VehicleModel.exists({ driver, isApproved: true })
    : await DriverDocumentModel.exists({ driver, status, kind: 'vehicle_registration' })
  if (!vehicleReady) throw new AppError(409, 'A vehicle registration document is needed')
}

/** Puts a driver in the queue for review. It does not verify anyone. */
export async function requestVerification(driver: string) {
  const profile = await findDriver(driver)
  if (profile.verificationStatus === 'verified') throw new AppError(409, 'You are already verified')
  await assertDocuments(profile, false)
  profile.set({ verificationStatus: 'pending', verificationNote: undefined })
  await profile.save()
  return getDriver(driver)
}

export async function reviewDocument(adminId: string, id: string, input: ReviewDocumentInput) {
  const document = await DriverDocumentModel.findById(id)
  if (!document) throw new AppError(404, 'Document not found')
  if (document.status !== 'pending') throw new AppError(409, 'This document was already reviewed')

  if (input.status === 'approved') {
    if (document.expiresOn && document.expiresOn < today()) {
      throw new AppError(409, 'This document has expired')
    }
    if (document.kind === 'vehicle_registration') {
      // Matches only while the vehicle still has the number plate on the document.
      const { matchedCount } = await VehicleModel.updateOne(
        { _id: document.vehicle, registration: document.documentNumber },
        { isApproved: true },
      )
      if (!matchedCount) throw new AppError(409, 'The vehicle’s registration number has changed')
    }
  }

  document.set({
    status: input.status,
    rejectionReason: input.status === 'rejected' ? input.reason : undefined,
    reviewedBy: adminId,
    reviewedAt: new Date(),
  })
  await document.save()
  return toDocumentView(document)
}

export async function reviewDriver(adminId: string, driver: string, input: ReviewDriverInput) {
  const profile = await findDriver(driver)
  const isVerified = input.status === 'verified'
  if (isVerified) {
    if (profile.verificationStatus !== 'pending') {
      throw new AppError(409, 'This driver has not asked to be verified')
    }
    await assertDocuments(profile, true)
  }

  // Applies only if nothing changed since it was read, such as the licence number.
  const { matchedCount } = await DriverProfileModel.updateOne(
    {
      _id: profile._id,
      verificationStatus: profile.verificationStatus,
      'licence.number': profile.licence?.number,
    },
    isVerified
      ? {
          $set: { verificationStatus: 'verified', verifiedAt: new Date(), verifiedBy: adminId },
          $unset: { verificationNote: 1 },
        }
      : {
          $set: { verificationStatus: 'rejected', verificationNote: input.reason },
          $unset: { verifiedAt: 1, verifiedBy: 1 },
        },
  )
  if (!matchedCount) throw new AppError(409, 'This driver’s details just changed. Review them again.')

  await notify([
    {
      user: profile.user,
      kind: 'account',
      title: isVerified ? 'You are verified' : 'Verification was not approved',
      body: isVerified ? 'You can now publish rides.' : input.reason,
      link: '/driver/profile',
    },
  ])
  return getDriver(driver)
}
