import {
  DriverDocumentModel,
  type DriverDocument,
  type DriverDocumentDocument,
} from '../models/DriverDocument.js'
import { DriverProfileModel, type DriverProfileDocument } from '../models/DriverProfile.js'
import { GoodsVehicleModel } from '../models/GoodsVehicle.js'
import { StoredFileModel } from '../models/StoredFile.js'
import { UserModel } from '../models/User.js'
import { VehicleModel } from '../models/Vehicle.js'
import { AppError } from '../utils/AppError.js'
import { today } from '../utils/time.js'
import { inTransaction } from '../utils/transaction.js'
import type { ReviewDocumentInput, ReviewDriverInput } from '../validators/admin.validators.js'
import type { DocumentInput } from '../validators/driver.validators.js'
import { recordAudit } from './audit.service.js'
import { notify, pushNotifications, saveNotifications } from './notification.service.js'
import { findDriver, getDriver } from './profile.service.js'
import { findVehicle } from './vehicle.service.js'

export function toDocumentView(document: DriverDocumentDocument) {
  return {
    id: document.id as string,
    kind: document.kind,
    vehicleId: document.vehicle?.toString(),
    fileId: document.file?.toString(),
    documentNumber: document.documentNumber,
    expiresOn: document.expiresOn,
    // For private Cloudinary-backed files, download URLs must be fetched via the authorized endpoint.
    fileUrl: document.file ? `/api/driver/documents/${document.id}/download` : document.fileUrl,
    status: document.status,
    rejectionReason: document.rejectionReason,
    submittedAt: document.createdAt.getTime(),
    reviewedAt: document.reviewedAt?.getTime(),
  }
}

/** Papers of goods vehicles are listed with those vehicles instead. */
export async function listDocuments(driver: string) {
  const documents = await DriverDocumentModel.find({ driver, goodsVehicle: null }).sort({ createdAt: -1 })
  return documents.map(toDocumentView)
}

function findLicence(profile: DriverProfileDocument) {
  const { licence } = profile
  if (!licence) throw new AppError(409, 'Add your licence details first')
  if (licence.expiresOn < today()) throw new AppError(409, 'This driving licence has expired')
  return licence
}

export async function submitDocument(
  driver: string,
  { vehicleId, fileId, fileUrl, ...input }: DocumentInput,
) {
  const fields: Partial<DriverDocument> = { ...input }

  if (fileId) {
    const fileFilter: Record<string, unknown> = {
      _id: fileId,
      owner: driver,
      status: 'active',
      visibility: 'private',
    }
    if (input.kind !== 'permit') {
      fileFilter.purpose = input.kind
    }
    const file = await StoredFileModel.findOne(fileFilter)
    if (!file) throw new AppError(404, 'Uploaded document file not found for this document type')
    fields.file = file._id
    // Placeholder internal reference so permanent private URLs are never stored or exposed.
    fields.fileUrl = `cloudinary:${file.publicId}`
  } else if (fileUrl) {
    fields.fileUrl = fileUrl
  } else {
    throw new AppError(400, 'Upload a document file or provide a link')
  }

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
async function assertDocuments(
  profile: DriverProfileDocument,
  onlyApproved: boolean,
): Promise<void> {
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
    : await DriverDocumentModel.exists({
        driver,
        status,
        kind: 'vehicle_registration',
        goodsVehicle: null,
      })
  if (!vehicleReady) throw new AppError(409, 'A vehicle registration document is needed')
}

/** Puts a driver in the queue for review. It does not verify anyone. */
export async function requestVerification(driver: string) {
  const profile = await findDriver(driver)
  if (profile.verificationStatus === 'verified') throw new AppError(409, 'You are already verified')
  await assertDocuments(profile, false)
  profile.set({ verificationStatus: 'pending', verificationNote: undefined })
  await profile.save()

  const view = await getDriver(driver)
  const admins = await UserModel.find({ roles: 'admin', status: 'active' }).select('_id')
  await notify(
    admins.map(({ _id }) => ({
      user: _id,
      kind: 'account',
      title: 'Driver waiting for verification',
      body: `${view.name} sent their documents.`,
      link: `/admin/drivers/${driver}`,
    })),
  )
  return view
}

const DOCUMENT_NAMES: Record<DriverDocument['kind'], string> = {
  driving_licence: 'driving licence',
  vehicle_registration: 'vehicle registration',
  insurance: 'insurance',
  permit: 'permit',
}

export async function reviewDocument(adminId: string, id: string, input: ReviewDocumentInput) {
  const reason = input.status === 'rejected' ? input.reason : undefined

  const { document, notifications } = await inTransaction(async (session) => {
    const document = await DriverDocumentModel.findById(id).session(session)
    if (!document) throw new AppError(404, 'Document not found')
    if (document.status !== 'pending') throw new AppError(409, 'This document was already reviewed')

    if (input.status === 'approved') {
      if (document.expiresOn && document.expiresOn < today()) {
        throw new AppError(409, 'This document has expired')
      }
      if (document.kind === 'vehicle_registration') {
        // Matches only while the vehicle still has the number plate on the document.
        const isCurrent = document.goodsVehicle
          ? // A goods vehicle is approved as a whole, in goodsAdmin.service.
            await GoodsVehicleModel.exists({
              _id: document.goodsVehicle,
              registration: document.documentNumber,
            }).session(session)
          : (
              await VehicleModel.updateOne(
                { _id: document.vehicle, registration: document.documentNumber },
                { isApproved: true },
                { session },
              )
            ).matchedCount
        if (!isCurrent) throw new AppError(409, 'The vehicle’s registration number has changed')
      }
    }

    document.set({
      status: input.status,
      rejectionReason: reason,
      reviewedBy: adminId,
      reviewedAt: new Date(),
    })
    await document.save({ session })

    const name = DOCUMENT_NAMES[document.kind]
    const owner = await UserModel.findById(document.driver).select('name').session(session)
    await recordAudit(
      {
        admin: adminId,
        action: `document.${input.status}`,
        target: document.driver,
        summary: `${owner?.name ?? 'Former driver'}, ${name}`,
        reason,
      },
      session,
    )
    const saved = await saveNotifications(
      reason === undefined
        ? []
        : [
            {
              user: document.driver,
              kind: 'account',
              title: `Your ${name} document was not accepted`,
              body: reason,
              link: document.goodsVehicle ? `/driver/goods/vehicles/${document.goodsVehicle}` : '/driver/profile',
            },
          ],
      session,
    )
    return { document, notifications: saved }
  })

  pushNotifications(notifications)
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

  const notifications = await inTransaction(async (session) => {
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
      { session },
    )
    if (!matchedCount) {
      throw new AppError(409, 'This driver’s details just changed. Review them again.')
    }

    const user = await UserModel.findById(driver).select('name').session(session)
    await recordAudit(
      {
        admin: adminId,
        action: `driver.${input.status}`,
        target: driver,
        summary: user?.name ?? 'Former driver',
        reason: isVerified ? undefined : input.reason,
      },
      session,
    )
    return saveNotifications(
      [
        {
          user: profile.user,
          kind: 'account',
          title: isVerified ? 'You are verified' : 'Verification was not approved',
          body: isVerified ? 'You can now publish rides.' : input.reason,
          link: '/driver/profile',
        },
      ],
      session,
    )
  })

  pushNotifications(notifications)
  return getDriver(driver)
}
