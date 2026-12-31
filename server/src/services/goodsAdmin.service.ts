import type { QueryFilter } from 'mongoose'
import { ComplaintModel, type Complaint, type ComplaintDocument } from '../models/Complaint.js'
import { DriverDocumentModel } from '../models/DriverDocument.js'
import { DriverProfileModel } from '../models/DriverProfile.js'
import { GoodsBookingModel, type GoodsBooking } from '../models/GoodsBooking.js'
import {
  GoodsProviderProfileModel,
  type GoodsProviderProfile,
} from '../models/GoodsProviderProfile.js'
import { GoodsQuoteModel } from '../models/GoodsQuote.js'
import { GoodsVehicleModel, type GoodsVehicle } from '../models/GoodsVehicle.js'
import { UserModel } from '../models/User.js'
import { AppError } from '../utils/AppError.js'
import { today } from '../utils/time.js'
import { inTransaction } from '../utils/transaction.js'
import type {
  AdminBookingsQuery,
  AdminComplaintsQuery,
  AdminProvidersQuery,
  AdminVehiclesQuery,
  ReviewGoodsVehicleInput,
  ReviewProviderInput,
  SuspendProviderInput,
  UpdateComplaintInput,
} from '../validators/goods.validators.js'
import { recordAudit } from './audit.service.js'
import { findUsers, toAdminRows, toCustomerBookings, toQuoteView } from './goods.views.js'
import {
  completeGoods,
  findGoodsBooking,
  getBookingFileUrl,
  toComplaintView,
} from './goodsBooking.service.js'
import {
  assertLicenceDocument,
  findProvider,
  getProvider,
  listGoodsDocuments,
  listGoodsVehicles,
  toGoodsVehicleViews,
} from './goodsProvider.service.js'
import { cancelGoods, JOB_STATUSES, moveBooking, OPEN_STATUSES } from './goodsStatus.js'
import { pushNotifications, saveNotifications } from './notification.service.js'

const contains = (text: string) => ({
  $regex: text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'),
  $options: 'i',
})

/* Overview */

export async function getGoodsStats() {
  const [groups, pending, verified, suspended, vehicles, complaints] = await Promise.all([
    GoodsBookingModel.aggregate<{ _id: GoodsBooking['status']; count: number }>([
      { $group: { _id: '$status', count: { $sum: 1 } } },
    ]),
    GoodsProviderProfileModel.countDocuments({ verificationStatus: 'pending' }),
    GoodsProviderProfileModel.countDocuments({ verificationStatus: 'verified', isSuspended: false }),
    GoodsProviderProfileModel.countDocuments({ isSuspended: true }),
    GoodsVehicleModel.countDocuments({ status: 'pending' }),
    ComplaintModel.countDocuments({
      goodsBooking: { $exists: true },
      status: { $in: ['open', 'in_review'] },
    }),
  ])
  const count = (statuses: GoodsBooking['status'][]) =>
    groups.filter(({ _id }) => statuses.includes(_id)).reduce((sum, group) => sum + group.count, 0)
  return {
    bookings: {
      total: groups.reduce((sum, group) => sum + group.count, 0),
      open: count(OPEN_STATUSES),
      current: count(JOB_STATUSES),
      completed: count(['completed']),
      cancelled: count(['cancelled']),
    },
    providers: { pending, verified, suspended },
    vehiclesToReview: vehicles,
    openComplaints: complaints,
  }
}

/* Bookings */

export async function listGoodsBookings({ status, mode, search, page, limit }: AdminBookingsQuery) {
  const isCode = search !== undefined && /^GT[A-Z0-9]{6}$/i.test(search)
  const filter: QueryFilter<GoodsBooking> = {
    ...(status && { status }),
    ...(mode && { pricingMode: mode }),
    ...(search && (isCode ? { code: search.toUpperCase() } : { 'contact.name': contains(search) })),
  }
  const [bookings, total] = await Promise.all([
    GoodsBookingModel.find(filter)
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit),
    GoodsBookingModel.countDocuments(filter),
  ])
  return { items: await toAdminRows(bookings), total, page, limit }
}

export async function getGoodsBooking(code: string) {
  const booking = await findGoodsBooking({ code })
  const [[view], quotes, complaints] = await Promise.all([
    toCustomerBookings([booking]),
    GoodsQuoteModel.find({ booking: booking._id }).sort({ createdAt: -1 }),
    ComplaintModel.find({ goodsBooking: booking._id }).sort({ createdAt: -1 }),
  ])
  const drivers = await findUsers(quotes.map(({ driver }) => driver))
  return {
    ...view!,
    customerId: booking.customer.toString(),
    quotes: quotes.map((quote) => ({
      ...toQuoteView(quote),
      driver: {
        id: quote.driver.toString(),
        name: drivers.get(quote.driver.toString())?.name ?? 'Former driver',
      },
    })),
    complaints: complaints.map(toComplaintView),
  }
}

export async function cancelGoodsBooking(adminId: string, code: string, reason: string) {
  await inTransaction(async (session) => {
    const booking = await findGoodsBooking({ code }, session)
    await cancelGoods(booking, 'admin', adminId, reason, session)
    await recordAudit(
      { admin: adminId, action: 'goods_booking.cancelled', target: booking._id, summary: code, reason },
      session,
    )
  })
  return getGoodsBooking(code)
}

/** For goods that arrived when the driver could show it neither by photo nor by code. */
export async function deliverGoodsBooking(adminId: string, code: string, reason: string) {
  await inTransaction(async (session) => {
    const booking = await findGoodsBooking({ code }, session)
    await moveBooking(
      booking,
      {
        to: ['delivered'],
        actor: 'admin',
        by: adminId,
        changes: { deliveryConfirmation: { method: 'admin', at: new Date() } },
      },
      session,
    )
    await recordAudit(
      { admin: adminId, action: 'goods_booking.delivered', target: booking._id, summary: code, reason },
      session,
    )
  })
  return getGoodsBooking(code)
}

/** For deliveries the customer never confirms. */
export async function completeGoodsBooking(adminId: string, code: string, reason: string) {
  await inTransaction(async (session) => {
    const booking = await findGoodsBooking({ code }, session)
    await completeGoods(booking, 'admin', adminId, session)
    await recordAudit(
      { admin: adminId, action: 'goods_booking.completed', target: booking._id, summary: code, reason },
      session,
    )
  })
  return getGoodsBooking(code)
}

export async function getFileUrl(adminId: string, code: string, fileId: string) {
  const booking = await findGoodsBooking({ code })
  const link = await getBookingFileUrl(booking, fileId)
  await inTransaction((session) =>
    recordAudit(
      { admin: adminId, action: 'goods_file.accessed', target: booking._id, summary: code },
      session,
    ),
  )
  return link
}

/* Providers */

export async function listProviders({ status, suspended, page, limit }: AdminProvidersQuery) {
  const filter: QueryFilter<GoodsProviderProfile> = {
    ...(status && { verificationStatus: status }),
    ...(suspended !== undefined && { isSuspended: suspended }),
  }
  const [profiles, total] = await Promise.all([
    // Longest wait first.
    GoodsProviderProfileModel.find(filter)
      .sort({ updatedAt: 1 })
      .skip((page - 1) * limit)
      .limit(limit),
    GoodsProviderProfileModel.countDocuments(filter),
  ])
  const items = await Promise.all(profiles.map(({ user }) => getProvider(user.toString())))
  return { items, total, page, limit }
}

export async function getProviderForReview(driver: string) {
  const [provider, vehicles, documents] = await Promise.all([
    getProvider(driver),
    listGoodsVehicles(driver),
    listGoodsDocuments(driver),
  ])
  return { ...provider, vehicles, documents }
}

export async function reviewProvider(adminId: string, driver: string, input: ReviewProviderInput) {
  await inTransaction(async (session) => {
    const profile = await findProvider(driver, session)
    const user = await UserModel.findById(driver).select('name').session(session)
    if (input.status === 'verified') {
      if (profile.verificationStatus !== 'pending') {
        throw new AppError(409, 'This provider has not asked to be verified')
      }
      const account = await DriverProfileModel.findOne({ user: driver }).session(session)
      await assertLicenceDocument(driver, account?.licence, ['approved'], session)
      if (!(await GoodsVehicleModel.exists({ driver, status: 'approved' }).session(session))) {
        throw new AppError(409, 'Approve a goods vehicle first')
      }
      profile.set({
        verificationStatus: 'verified',
        verificationNote: undefined,
        verifiedLicence: account!.licence!.number,
        verifiedAt: new Date(),
        verifiedBy: adminId,
      })
    } else {
      profile.set({
        verificationStatus: 'rejected',
        verificationNote: input.reason,
        verifiedLicence: undefined,
        verifiedAt: undefined,
        verifiedBy: undefined,
      })
    }
    await profile.save({ session })
    await recordAudit(
      {
        admin: adminId,
        action: `goods_provider.${input.status}`,
        target: driver,
        summary: user?.name ?? 'Former driver',
        reason: input.status === 'rejected' ? input.reason : undefined,
      },
      session,
    )
    const isVerified = input.status === 'verified'
    return saveNotifications(
      [
        {
          user: profile.user,
          kind: 'goods',
          title: isVerified ? 'Goods transport verified' : 'Goods verification not approved',
          body: isVerified ? 'You can now accept goods transport jobs.' : input.reason,
          link: '/driver/goods',
        },
      ],
      session,
    )
  }).then(pushNotifications)
  return getProviderForReview(driver)
}

/** Stops new goods jobs only. Taxi rides and the account itself are not affected. */
export async function suspendProvider(
  adminId: string,
  driver: string,
  { isSuspended, reason }: SuspendProviderInput,
) {
  await inTransaction(async (session) => {
    const profile = await findProvider(driver, session)
    if (profile.isSuspended === isSuspended) return
    const user = await UserModel.findById(driver).select('name').session(session)
    profile.set({ isSuspended, suspensionReason: isSuspended ? reason : undefined })
    await profile.save({ session })
    await recordAudit(
      {
        admin: adminId,
        action: isSuspended ? 'goods_provider.suspended' : 'goods_provider.reactivated',
        target: driver,
        summary: user?.name ?? 'Former driver',
        reason,
      },
      session,
    )
    return saveNotifications(
      [
        {
          user: profile.user,
          kind: 'goods',
          title: isSuspended ? 'Goods transport suspended' : 'Goods transport reactivated',
          body: isSuspended ? reason : 'You can accept new goods transport jobs again.',
          link: '/driver/goods',
        },
      ],
      session,
    )
  }).then((saved) => {
    if (saved) pushNotifications(saved)
  })
  return getProviderForReview(driver)
}

/* Vehicles */

export async function listVehiclesForReview({ status, category, page, limit }: AdminVehiclesQuery) {
  const filter: QueryFilter<GoodsVehicle> = {
    ...(status && { status }),
    ...(category && { category }),
  }
  const [vehicles, total] = await Promise.all([
    GoodsVehicleModel.find(filter)
      .sort({ createdAt: 1 })
      .skip((page - 1) * limit)
      .limit(limit),
    GoodsVehicleModel.countDocuments(filter),
  ])
  const [views, drivers] = await Promise.all([
    toGoodsVehicleViews(vehicles),
    findUsers(vehicles.map(({ driver }) => driver)),
  ])
  return {
    items: vehicles.map(({ driver }, index) => ({
      ...views[index]!,
      driver: {
        id: driver.toString(),
        name: drivers.get(driver.toString())?.name ?? 'Former driver',
      },
    })),
    total,
    page,
    limit,
  }
}

/** Approving an approved vehicle again picks up a renewed insurance. */
export async function reviewGoodsVehicle(adminId: string, id: string, input: ReviewGoodsVehicleInput) {
  const vehicle = await inTransaction(async (session) => {
    const vehicle = await GoodsVehicleModel.findById(id).session(session)
    if (!vehicle) throw new AppError(404, 'Vehicle not found')
    if (vehicle.revision !== input.revision) {
      throw new AppError(409, 'This vehicle’s details just changed. Review them again.')
    }

    if (input.status === 'approved') {
      const documents = await DriverDocumentModel.find({
        goodsVehicle: vehicle._id,
        status: 'approved',
      }).session(session)
      const isRegistered = documents.some(
        ({ kind, documentNumber }) =>
          kind === 'vehicle_registration' && documentNumber === vehicle.registration,
      )
      if (!isRegistered) throw new AppError(409, 'Approve the registration document first')
      const insuredUntil = documents
        .flatMap(({ kind, expiresOn }) => (kind === 'insurance' && expiresOn ? expiresOn : []))
        .sort()
        .at(-1)
      if (!insuredUntil || insuredUntil < today()) {
        throw new AppError(409, 'Approve a current insurance document first')
      }
      vehicle.set({ status: 'approved', rejectionReason: undefined, insuredUntil })
    } else {
      vehicle.set({ status: 'rejected', rejectionReason: input.reason, insuredUntil: undefined })
    }
    vehicle.revision += 1
    await vehicle.save({ session })
    const owner = await UserModel.findById(vehicle.driver).select('name').session(session)
    await recordAudit(
      {
        admin: adminId,
        action: `goods_vehicle.${input.status}`,
        target: vehicle.driver,
        summary: `${owner?.name ?? 'Former driver'}, ${vehicle.registration}`,
        reason: input.status === 'rejected' ? input.reason : undefined,
      },
      session,
    )
    const isApproved = input.status === 'approved'
    const saved = await saveNotifications(
      [
        {
          user: vehicle.driver,
          kind: 'goods',
          title: isApproved ? 'Goods vehicle approved' : 'Goods vehicle not approved',
          body: isApproved
            ? `${vehicle.registration} is ready for goods jobs.`
            : `${vehicle.registration}: ${input.reason}`,
          link: `/driver/goods/vehicles/${vehicle.id}`,
        },
      ],
      session,
    )
    return { vehicle, notifications: saved }
  })
  pushNotifications(vehicle.notifications)
  const [view] = await toGoodsVehicleViews([vehicle.vehicle])
  return view!
}

/* Complaints */

async function toAdminComplaints(complaints: ComplaintDocument[]) {
  const [bookings, people] = await Promise.all([
    GoodsBookingModel.find({
      _id: { $in: complaints.flatMap(({ goodsBooking }) => goodsBooking ?? []) },
    }).select('code'),
    findUsers(complaints.flatMap(({ reporter, against }) => [reporter, ...(against ? [against] : [])])),
  ])
  const person = (id: Complaint['against']) =>
    id && { id: id.toString(), name: people.get(id.toString())?.name ?? 'Former user' }
  return complaints.map((complaint) => ({
    ...toComplaintView(complaint),
    bookingId: bookings.find(({ _id }) => complaint.goodsBooking?.equals(_id))?.code,
    reporter: person(complaint.reporter),
    against: person(complaint.against),
  }))
}

export async function listComplaints({ status, page, limit }: AdminComplaintsQuery) {
  const filter: QueryFilter<Complaint> = {
    goodsBooking: { $exists: true },
    ...(status && { status }),
  }
  const [complaints, total] = await Promise.all([
    ComplaintModel.find(filter)
      .sort({ createdAt: 1 })
      .skip((page - 1) * limit)
      .limit(limit),
    ComplaintModel.countDocuments(filter),
  ])
  return { items: await toAdminComplaints(complaints), total, page, limit }
}

export async function updateComplaint(adminId: string, id: string, input: UpdateComplaintInput) {
  const complaint = await inTransaction(async (session) => {
    const complaint = await ComplaintModel.findOne({
      _id: id,
      goodsBooking: { $exists: true },
    }).session(session)
    if (!complaint) throw new AppError(404, 'Complaint not found')
    if (complaint.status === 'resolved' || complaint.status === 'dismissed') {
      throw new AppError(409, 'This complaint is already closed')
    }
    const resolution = input.status === 'in_review' ? undefined : input.resolution
    complaint.set({ status: input.status, resolution, handledBy: adminId })
    await complaint.save({ session })
    await recordAudit(
      {
        admin: adminId,
        action: 'goods_complaint.updated',
        target: complaint.goodsBooking!,
        summary: `Complaint ${input.status.replace('_', ' ')}`,
        reason: resolution,
      },
      session,
    )
    return complaint
  })
  const [view] = await toAdminComplaints([complaint])
  return view!
}
