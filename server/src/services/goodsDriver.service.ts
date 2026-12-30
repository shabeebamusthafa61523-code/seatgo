import { randomInt } from 'node:crypto'
import type { ClientSession, QueryFilter } from 'mongoose'
import { GoodsBookingModel, type GoodsBooking } from '../models/GoodsBooking.js'
import type { GoodsProviderProfile } from '../models/GoodsProviderProfile.js'
import { GoodsQuoteModel } from '../models/GoodsQuote.js'
import { AppError } from '../utils/AppError.js'
import { inTransaction } from '../utils/transaction.js'
import type {
  JobStatusInput,
  ListGoodsQuery,
  ListRequestsQuery,
  ProofInput,
  QuoteInput,
} from '../validators/goods.validators.js'
import { assertOwnFiles } from './file.service.js'
import { toJobView, toQuoteView, toRequestView } from './goods.views.js'
import { findGoodsBooking, getBookingFileUrl } from './goodsBooking.service.js'
import {
  claimProviderAndVehicle,
  listUsableVehicles,
  requireProvider,
  requireSuitableVehicle,
} from './goodsProvider.service.js'
import { canMove, moveBooking, OPEN_STATUSES } from './goodsStatus.js'
import { pushNotifications, saveNotifications } from './notification.service.js'

const HOUR_MS = 3_600_000
const DAY_MS = 24 * HOUR_MS
const MAX_PROOF_PHOTOS = 5
const MAX_CODE_ATTEMPTS = 5

/* Requests */

/** Bookings in the driver's area that one of their approved vehicles can carry. Null if none can be. */
async function suitableFor(
  driver: string,
  provider: GoodsProviderProfile,
  session: ClientSession | null = null,
): Promise<QueryFilter<GoodsBooking> | null> {
  const vehicles = await listUsableVehicles(driver, session)
  if (!vehicles.length) return null
  return {
    customer: { $ne: driver },
    // Someone who gave the job up does not get it back.
    'previousAssignments.driver': { $ne: driver },
    $and: [
      {
        $or: [
          { 'pickup.district': { $in: provider.operatingDistricts } },
          { 'pickup.place': { $in: provider.operatingPlaces } },
        ],
      },
      {
        $or: vehicles.map(({ category, maxLoadKg }) => ({
          'vehicleCategory.key': category,
          'goods.weightKg': { $lte: maxLoadKg },
        })),
      },
    ],
  }
}

const isOpen = () => ({ status: { $in: OPEN_STATUSES }, openUntil: { $gt: new Date() } })

export async function listRequests(driver: string, { mode, page, limit }: ListRequestsQuery) {
  const provider = await requireProvider(driver)
  const suitable = provider.isAvailable ? await suitableFor(driver, provider) : null
  if (!suitable) return { items: [], total: 0, page, limit }

  const filter: QueryFilter<GoodsBooking> = {
    ...suitable,
    ...isOpen(),
    declinedBy: { $ne: driver },
    ...(mode && { pricingMode: mode }),
  }
  const [bookings, total] = await Promise.all([
    // The soonest pickup first.
    GoodsBookingModel.find(filter)
      .sort({ pickupAt: 1 })
      .skip((page - 1) * limit)
      .limit(limit),
    GoodsBookingModel.countDocuments(filter),
  ])
  const quotes = await GoodsQuoteModel.find({
    driver,
    booking: { $in: bookings.map(({ _id }) => _id) },
    status: 'active',
  })
  return {
    items: bookings.map((booking) =>
      toRequestView(booking, quotes.find((quote) => quote.booking.equals(booking._id))),
    ),
    total,
    page,
    limit,
  }
}

/** Finds a booking only if this driver could have been offered it. */
async function findRequest(driver: string, code: string, session: ClientSession | null = null) {
  const provider = await requireProvider(driver, session)
  const suitable = await suitableFor(driver, provider, session)
  const booking =
    suitable && (await GoodsBookingModel.findOne({ ...suitable, code }).session(session))
  if (!booking) throw new AppError(404, 'We could not find this request.')
  if (!OPEN_STATUSES.includes(booking.status)) {
    throw new AppError(409, 'This request is no longer waiting for an answer.')
  }
  if (booking.openUntil.getTime() <= Date.now()) {
    throw new AppError(409, 'The time to answer this request has passed.')
  }
  return { booking, provider }
}

/** For answering a request. Looking at one is possible while unavailable. */
async function findAnswerable(driver: string, code: string, session: ClientSession) {
  const { booking, provider } = await findRequest(driver, code, session)
  if (!provider.isAvailable) throw new AppError(409, 'Set yourself as available first')
  return booking
}

export async function getRequest(driver: string, code: string) {
  const { booking } = await findRequest(driver, code)
  const quote = await GoodsQuoteModel.findOne({ driver, booking: booking._id, status: 'active' })
  return toRequestView(booking, quote ?? undefined)
}

/** Takes a job at the listed price. Of several drivers answering together, only one succeeds. */
export async function acceptRequest(driver: string, code: string, vehicleId: string) {
  const { booking, notifications } = await inTransaction(async (session) => {
    const booking = await findAnswerable(driver, code, session)
    if (booking.pricingMode !== 'fixed' || !booking.estimate) {
      throw new AppError(409, 'This customer is asking for quotes.')
    }
    const claim = await claimProviderAndVehicle(driver, vehicleId, booking, session)
    const { vehicleFare, loadingCharge, unloadingCharge, total } = booking.estimate
    const moved = await moveBooking(
      booking,
      {
        to: ['confirmed', 'driver_assigned'],
        actor: 'driver',
        by: driver,
        changes: {
          ...claim,
          confirmedPrice: {
            vehicleFare,
            loadingCharge,
            unloadingCharge,
            total,
            source: 'fixed',
            confirmedAt: new Date(),
          },
        },
      },
      session,
    )
    const saved = await saveNotifications(
      [
        {
          user: moved.customer,
          kind: 'goods',
          title: 'Driver assigned for your goods',
          body: `A driver accepted booking ${code}.`,
          link: `/goods/bookings/${code}`,
        },
      ],
      session,
    )
    return { booking: moved, notifications: saved }
  })
  pushNotifications(notifications)
  return toJobView(booking)
}

/** Hides a request from this driver. Others can still take it. */
export async function declineRequest(driver: string, code: string): Promise<void> {
  const { booking } = await findRequest(driver, code)
  await GoodsBookingModel.updateOne({ _id: booking._id }, { $addToSet: { declinedBy: driver } })
}

/** Sends a quote. A new one takes the place of the driver's last one. */
export async function submitQuote(driver: string, code: string, input: QuoteInput) {
  const quote = await inTransaction(async (session) => {
    const booking = await findAnswerable(driver, code, session)
    if (booking.pricingMode !== 'quote') {
      throw new AppError(409, 'This request has a set price. Accept or decline it.')
    }
    if (
      (input.loadingCharge && !booking.loadingAssistance) ||
      (input.unloadingCharge && !booking.unloadingAssistance)
    ) {
      throw new AppError(400, 'The customer did not ask for this help')
    }
    const vehicle = await requireSuitableVehicle(driver, input.vehicleId, booking, session)
    await GoodsQuoteModel.updateMany(
      { booking: booking._id, driver, status: 'active' },
      { status: 'withdrawn' },
      { session },
    )
    const { vehicleFare, loadingCharge, unloadingCharge, note, validHours } = input
    const [created] = await GoodsQuoteModel.create(
      [
        {
          booking: booking._id,
          driver,
          vehicle: vehicle._id,
          vehicleFare,
          loadingCharge,
          unloadingCharge,
          total: vehicleFare + loadingCharge + unloadingCharge,
          note,
          expiresAt: new Date(
            Math.min(Date.now() + validHours * HOUR_MS, booking.openUntil.getTime()),
          ),
        },
      ],
      { session },
    )
    if (booking.status === 'quotation_pending') {
      await moveBooking(booking, { to: ['quotation_received'], actor: 'driver', by: driver }, session)
    } else {
      await touchBooking(booking._id, session)
    }
    const saved = await saveNotifications(
      [
        {
          user: booking.customer,
          kind: 'goods',
          title: 'New quote received',
          body: `A driver quoted ₹${created!.total} for booking ${code}.`,
          link: `/goods/bookings/${code}`,
        },
      ],
      session,
    )
    return { quote: created!, notifications: saved }
  })
  pushNotifications(quote.notifications)
  return toQuoteView(quote.quote)
}

/** Makes a change to the quotes conflict with a selection or cancellation at the same moment. */
const touchBooking = (id: unknown, session: ClientSession) =>
  GoodsBookingModel.updateOne({ _id: id as string }, { $inc: { revision: 1 } }, { session })

export async function withdrawQuote(driver: string, code: string): Promise<void> {
  await inTransaction(async (session) => {
    // Always possible, even for a driver who is no longer offered this booking.
    const booking = await GoodsBookingModel.findOne({ code }).session(session)
    const quote =
      booking &&
      (await GoodsQuoteModel.findOne({ booking: booking._id, driver, status: 'active' }).session(session))
    if (!quote) throw new AppError(404, 'You have no open quote for this request.')
    quote.status = 'withdrawn'
    await quote.save({ session })

    const hasOthers = await GoodsQuoteModel.exists({
      booking: booking._id,
      status: 'active',
    }).session(session)
    if (!hasOthers) {
      await moveBooking(booking, { to: ['quotation_pending'], actor: 'driver', by: driver }, session)
    } else {
      await touchBooking(booking._id, session)
    }
  })
}

/* Jobs */

export async function listJobs(driver: string, { status, page, limit }: ListGoodsQuery) {
  const filter = { driver, ...(status && { status }) }
  const [bookings, total] = await Promise.all([
    GoodsBookingModel.find(filter)
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit),
    GoodsBookingModel.countDocuments(filter),
  ])
  return { items: bookings.map(toJobView), total, page, limit }
}

export async function getJob(driver: string, code: string) {
  return toJobView(await findGoodsBooking({ code, driver }))
}

/** Suspended providers can still finish a job, so that no goods are left on the road. */
export async function setJobStatus(driver: string, code: string, input: JobStatusInput) {
  const { status } = input
  const hasCode = status === 'delivered' && input.deliveryCode !== undefined
  if (hasCode) await checkDeliveryCode(driver, code, input.deliveryCode!)

  const booking = await inTransaction(async (session) => {
    const booking = await findGoodsBooking({ code, driver }, session)
    const changes: Partial<GoodsBooking> = {}
    if (status === 'in_transit') {
      changes.deliveryCode = String(randomInt(1_000_000)).padStart(6, '0')
    }
    if (status === 'delivered' && canMove(booking.status, status, 'driver')) {
      if (!hasCode && !booking.proof.photos.length) {
        throw new AppError(409, 'Add a delivery photo, or enter the delivery code from the customer.')
      }
      changes.deliveryConfirmation = { method: hasCode ? 'code' : 'photo', at: new Date() }
    }
    const moved = await moveBooking(booking, { to: [status], actor: 'driver', by: driver, changes }, session)
    const statusTitles: Partial<Record<typeof status, [string, string]>> = {
      driver_arrived: ['Driver arrived', `Your driver arrived for booking ${code}.`],
      goods_picked_up: ['Goods picked up', `Your goods for booking ${code} have been picked up.`],
      in_transit: ['Goods on the way', `Booking ${code} is in transit. Your delivery code is ready.`],
      delivered: ['Goods delivered', `Booking ${code} is marked delivered. Please confirm receipt.`],
    }
    const copy = statusTitles[status]
    const saved = copy
      ? await saveNotifications(
          [
            {
              user: moved.customer,
              kind: 'goods',
              title: copy[0],
              body: copy[1],
              link: `/goods/bookings/${code}`,
            },
          ],
          session,
        )
      : []
    return { booking: moved, notifications: saved }
  })
  pushNotifications(booking.notifications)
  return toJobView(booking.booking)
}

/** Each try is counted before it is checked, so trying many at once does not help. */
async function checkDeliveryCode(driver: string, code: string, deliveryCode: string): Promise<void> {
  const booking = await GoodsBookingModel.findOneAndUpdate(
    { code, driver, status: 'in_transit', deliveryCodeAttempts: { $lt: MAX_CODE_ATTEMPTS } },
    { $inc: { deliveryCodeAttempts: 1 } },
    { returnDocument: 'after' },
  ).select('+deliveryCode')
  if (!booking) {
    const { status } = await findGoodsBooking({ code, driver })
    // Any other status is refused with its own message when the booking is moved.
    if (status !== 'in_transit') return
    throw new AppError(409, 'Too many wrong codes. Add a delivery photo or contact SeatGo.')
  }
  if (booking.deliveryCode !== deliveryCode) {
    const message = 'That code is not correct. Ask the customer to read it out again.'
    throw new AppError(400, message, [{ path: 'deliveryCode', message }])
  }
}

/** Gives a job up before pickup. The booking is offered to other drivers, never to this one again. */
export async function cancelJob(driver: string, code: string, reason: string): Promise<void> {
  const notifications = await inTransaction(async (session) => {
    const booking = await findGoodsBooking({ code, driver }, session)
    const next = booking.pricingMode === 'fixed' ? 'requested' : 'quotation_pending'
    if (booking.status === 'goods_picked_up' || booking.status === 'in_transit') {
      throw new AppError(409, 'You already have the goods. Contact SeatGo to stop this job.')
    }
    const now = new Date()
    await moveBooking(
      booking,
      {
        to: [next],
        actor: 'driver',
        by: driver,
        // Leaves other drivers time to answer, even when the pickup was about to happen.
        changes: { openUntil: new Date(Math.max(booking.pickupAt.getTime(), now.getTime() + DAY_MS)) },
        release: {
          driver: booking.driver!,
          vehicle: booking.vehicle,
          vehicleSnapshot: booking.vehicleSnapshot,
          confirmedPrice: booking.confirmedPrice,
          cancelledAt: now,
          reason,
        },
      },
      session,
    )
    await GoodsQuoteModel.updateOne(
      { booking: booking._id, driver, status: 'selected' },
      { status: 'withdrawn' },
      { session },
    )
    return saveNotifications(
      [
        {
          user: booking.customer,
          kind: 'goods',
          title: 'Your driver cancelled',
          body: `We are offering booking ${code} to other drivers. You do not need to book again.`,
          link: `/goods/bookings/${code}`,
        },
      ],
      session,
    )
  })
  pushNotifications(notifications)
}

export async function addProof(driver: string, code: string, { photoIds, note }: ProofInput) {
  await assertOwnFiles(driver, photoIds, 'delivery_proof')
  const booking = await inTransaction(async (session) => {
    const booking = await findGoodsBooking({ code, driver }, session)
    if (booking.status !== 'in_transit' && booking.status !== 'delivered') {
      throw new AppError(409, 'Delivery photos can be added from the journey until the customer confirms.')
    }
    const added = photoIds.filter((id) => !booking.proof.photos.some((photo) => photo.equals(id)))
    if (booking.proof.photos.length + added.length > MAX_PROOF_PHOTOS) {
      throw new AppError(409, `A delivery can have at most ${MAX_PROOF_PHOTOS} photos.`)
    }
    const updated = await GoodsBookingModel.findOneAndUpdate(
      { _id: booking._id, revision: booking.revision },
      {
        $push: { 'proof.photos': { $each: added } },
        $inc: { revision: 1 },
        ...(note !== undefined && { $set: { 'proof.note': note } }),
      },
      { session, returnDocument: 'after' },
    )
    if (!updated) throw new AppError(409, 'This booking just changed. Refresh and try again.')
    return updated
  })
  return toJobView(booking)
}

/** Goods photos while deciding on a request, and everything on a job of one's own. */
export async function getDriverFileUrl(driver: string, code: string, fileId: string) {
  const job = await GoodsBookingModel.findOne({ code, driver, status: { $ne: 'cancelled' } })
  if (job) return getBookingFileUrl(job, fileId)
  return getBookingFileUrl((await findRequest(driver, code)).booking, fileId)
}
