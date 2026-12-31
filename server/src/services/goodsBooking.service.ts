import { randomInt } from 'node:crypto'
import type { ClientSession } from 'mongoose'
import { PLACE_DISTRICTS } from '../data/goods.js'
import { PLACES } from '../data/places.js'
import { ComplaintModel, type ComplaintDocument } from '../models/Complaint.js'
import {
  GoodsBookingModel,
  type GoodsBookingDocument,
  type GoodsLocation,
  type GoodsStatus,
} from '../models/GoodsBooking.js'
import { GoodsProviderProfileModel } from '../models/GoodsProviderProfile.js'
import { GoodsQuoteModel } from '../models/GoodsQuote.js'
import { GoodsVehicleModel } from '../models/GoodsVehicle.js'
import { AppError } from '../utils/AppError.js'
import { addDays, fromIst } from '../utils/time.js'
import { inTransaction } from '../utils/transaction.js'
import type {
  ComplaintInput,
  CreateGoodsBookingInput,
  EstimateInput,
  GoodsLocationInput,
  ListGoodsQuery,
} from '../validators/goods.validators.js'
import { assertOwnFiles, getPrivateFileUrl } from './file.service.js'
import { findUsers, toCustomerBookings, toQuoteView } from './goods.views.js'
import { assertLoad, calculateFare, findActiveCategory } from './goodsPricing.service.js'
import {
  claimProviderAndVehicle,
  findEligibleProviders,
  getPhotoUrls,
  hasAvailableDriver,
} from './goodsProvider.service.js'
import { cancelGoods, moveBooking } from './goodsStatus.js'
import { notify, pushNotifications, saveNotifications } from './notification.service.js'
import { getUser } from './profile.service.js'

// No I, O, 0 or 1, which are easily misread.
const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
const createCode = () =>
  `GT${Array.from({ length: 6 }, () => CODE_CHARS[randomInt(CODE_CHARS.length)]).join('')}`

const NOT_FOUND = 'We could not find this booking.'

export async function findGoodsBooking(
  filter: { code: string; customer?: string; driver?: string },
  session: ClientSession | null = null,
): Promise<GoodsBookingDocument> {
  const booking = await GoodsBookingModel.findOne(filter).session(session)
  if (!booking) throw new AppError(404, NOT_FOUND)
  return booking
}

async function toCustomerBooking(booking: GoodsBookingDocument) {
  const [view] = await toCustomerBookings([booking])
  return view!
}

export async function getEstimate({ vehicleCategory, weightKg, ...trip }: EstimateInput) {
  const category = await findActiveCategory(vehicleCategory)
  assertLoad(category, weightKg, 'weightKg')
  return {
    ...calculateFare(category, trip),
    driversAvailable: await hasAvailableDriver({
      category: category.key,
      weightKg,
      place: trip.pickup.place,
      district: trip.pickup.district,
    }),
  }
}

function toLocation({ place, locality, district, address, pin }: GoodsLocationInput): GoodsLocation {
  return {
    place,
    // The listed towns have one spelling and one district, whatever was sent with them.
    locality: place ? PLACES[place].name : locality!,
    district: place ? PLACE_DISTRICTS[place] : district,
    address,
    pin: pin && { type: 'Point', coordinates: [pin.lng, pin.lat] },
  }
}

export async function createGoodsBooking(customer: string, input: CreateGoodsBookingInput) {
  const { goods, timing, pricingMode, loadingAssistance, unloadingAssistance } = input
  const [account, category] = await Promise.all([
    getUser(customer),
    findActiveCategory(input.vehicleCategory),
  ])
  assertLoad(category, goods.weightKg, 'goods.weightKg')
  await assertOwnFiles(customer, goods.photoIds, 'goods_photo')

  const fare = calculateFare(category, input)
  if (pricingMode === 'fixed') {
    if (fare.status !== 'estimated') throw new AppError(409, `${fare.reason} Ask for quotes instead.`)
    if (fare.estimate.total !== input.expectedTotal) {
      throw new AppError(409, 'The estimated price has just changed. Check it and try again.')
    }
  }

  const now = new Date()
  const pickupAt = timing.type === 'scheduled' ? fromIst(timing.date, timing.time) : now
  const status: GoodsStatus = pricingMode === 'fixed' ? 'requested' : 'quotation_pending'
  const { photoIds, ...goodsFields } = goods
  const booking = await GoodsBookingModel.create({
    code: createCode(),
    customer,
    contact: input.contact ?? { name: account.name, phone: account.phone },
    pickup: toLocation(input.pickup),
    delivery: toLocation(input.delivery),
    timing: timing.type,
    pickupAt,
    openUntil: timing.type === 'scheduled' ? pickupAt : addDays(now, 1),
    goods: { ...goodsFields, photos: photoIds },
    vehicleCategory: { key: category.key, name: category.name },
    loadingAssistance,
    unloadingAssistance,
    instructions: input.instructions,
    pricingMode,
    // Shown as a guide when the customer asks for quotes.
    estimate: fare.status === 'estimated' ? fare.estimate : undefined,
    status,
    statusHistory: [{ status, at: now, by: customer, actor: 'customer' }],
  })
  // Alert eligible available drivers in the pickup area.
  const vehicleDrivers = await GoodsVehicleModel.distinct('driver', {
    category: category.key,
    status: 'approved',
    maxLoadKg: { $gte: goods.weightKg },
    driver: { $ne: customer },
  })
  const pickupLoc = toLocation(input.pickup)
  const nearby = await GoodsProviderProfileModel.find({
    user: { $in: vehicleDrivers },
    isAvailable: true,
    verificationStatus: 'verified',
    isSuspended: false,
    $or: [
      { operatingDistricts: pickupLoc.district },
      ...(pickupLoc.place ? [{ operatingPlaces: pickupLoc.place }] : []),
    ],
  }).select('user')
  if (nearby.length > 0) {
    const eligible = await findEligibleProviders(nearby.map(({ user }) => user))
    if (eligible.size > 0) {
      await notify(
        [...eligible.values()].map(({ user: driverId }) => ({
          user: driverId,
          kind: 'goods' as const,
          title: pricingMode === 'fixed' ? 'New goods request' : 'New quote request',
          body: `${category.name}, ${goods.weightKg} kg from ${pickupLoc.locality}.`,
          link: '/driver/goods',
        })),
      )
    }
  }
  return toCustomerBooking(booking)
}

export async function listGoodsBookings(customer: string, { status, page, limit }: ListGoodsQuery) {
  const filter = { customer, ...(status && { status }) }
  const [bookings, total] = await Promise.all([
    GoodsBookingModel.find(filter)
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit),
    GoodsBookingModel.countDocuments(filter),
  ])
  return { items: await toCustomerBookings(bookings), total, page, limit }
}

export async function getGoodsBooking(customer: string, code: string) {
  const booking = await findGoodsBooking({ code, customer })
  const view = await toCustomerBooking(booking)
  if (booking.status !== 'in_transit') return view
  const secret = await GoodsBookingModel.findById(booking._id).select('+deliveryCode')
  return { ...view, deliveryCode: secret?.deliveryCode }
}

/** Photos of the goods and of the delivery. */
export async function getBookingFileUrl(booking: GoodsBookingDocument, fileId: string) {
  const isPart = [...booking.goods.photos, ...booking.proof.photos].some((id) => id.equals(fileId))
  if (!isPart) throw new AppError(404, 'File not found')
  return getPrivateFileUrl(fileId)
}

export async function getCustomerFileUrl(customer: string, code: string, fileId: string) {
  return getBookingFileUrl(await findGoodsBooking({ code, customer }), fileId)
}

export async function cancelGoodsBooking(customer: string, code: string, reason?: string) {
  const { booking, notifications } = await inTransaction(async (session) => {
    const existing = await findGoodsBooking({ code, customer }, session)
    const assignedDriver = existing.driver
    const cancelled = await cancelGoods(existing, 'customer', customer, reason, session)
    const saved = assignedDriver
      ? await saveNotifications(
          [
            {
              user: assignedDriver,
              kind: 'goods',
              title: 'Goods booking cancelled',
              body: `The customer cancelled booking ${code}.`,
              link: '/driver/goods',
            },
          ],
          session,
        )
      : []
    return { booking: cancelled, notifications: saved }
  })
  pushNotifications(notifications)
  return toCustomerBooking(booking)
}

/** Ends a delivered booking and counts it for the driver. */
export async function completeGoods(
  booking: GoodsBookingDocument,
  actor: 'customer' | 'admin',
  by: string,
  session: ClientSession,
) {
  const completed = await moveBooking(
    booking,
    {
      to: ['completed'],
      actor,
      by,
      // An admin closing it is not the customer saying that everything arrived.
      changes: actor === 'customer' ? { receiptConfirmedAt: new Date() } : undefined,
    },
    session,
  )
  await GoodsProviderProfileModel.updateOne(
    { user: booking.driver },
    { $inc: { jobsCompleted: 1 } },
    { session },
  )
  return completed
}

export async function confirmReceipt(customer: string, code: string) {
  const { booking, notifications } = await inTransaction(async (session) => {
    const completed = await completeGoods(
      await findGoodsBooking({ code, customer }, session),
      'customer',
      customer,
      session,
    )
    const saved = completed.driver
      ? await saveNotifications(
          [
            {
              user: completed.driver,
              kind: 'goods',
              title: 'Delivery confirmed',
              body: `The customer confirmed receipt for booking ${code}.`,
              link: '/driver/goods',
            },
          ],
          session,
        )
      : []
    return { booking: completed, notifications: saved }
  })
  pushNotifications(notifications)
  return toCustomerBooking(booking)
}

/* Quotes */

/** Only quotes that can be chosen right now, cheapest first. */
export async function listQuotes(customer: string, code: string) {
  const booking = await findGoodsBooking({ code, customer })
  const quotes = await GoodsQuoteModel.find({
    booking: booking._id,
    status: 'active',
    expiresAt: { $gt: new Date() },
  }).sort({ total: 1, createdAt: 1 })
  const driverIds = quotes.map(({ driver }) => driver)
  const [providers, users, vehicles] = await Promise.all([
    findEligibleProviders(driverIds),
    findUsers(driverIds),
    GoodsVehicleModel.find({ _id: { $in: quotes.map(({ vehicle }) => vehicle) }, status: 'approved' }),
  ])
  const urls = await getPhotoUrls(vehicles.flatMap(({ photos }) => photos))

  return quotes.flatMap((quote) => {
    const provider = providers.get(quote.driver.toString())
    const user = users.get(quote.driver.toString())
    const vehicle = vehicles.find(({ _id }) => _id.equals(quote.vehicle))
    if (!provider || !user || !vehicle) return []
    return {
      ...toQuoteView(quote),
      driver: { name: user.name, photoUrl: user.photoUrl, jobsCompleted: provider.jobsCompleted },
      // The number plate follows once the quote is chosen.
      vehicle: {
        model: vehicle.vehicleModel,
        maxLoadKg: vehicle.maxLoadKg,
        photos: vehicle.photos.flatMap((id) => urls.get(id.toString()) ?? []),
      },
    }
  })
}

export async function selectQuote(customer: string, code: string, quoteId: string) {
  const booking = await inTransaction(async (session) => {
    const booking = await findGoodsBooking({ code, customer }, session)
    const now = new Date()
    const quote = await GoodsQuoteModel.findOne({ _id: quoteId, booking: booking._id }).session(session)
    if (!quote) throw new AppError(404, 'Quote not found')
    if (booking.status !== 'quotation_received' || quote.status !== 'active') {
      throw new AppError(409, 'This quote is no longer available.')
    }
    if (quote.expiresAt <= now) throw new AppError(409, 'This quote has expired.')

    const driver = quote.driver.toString()
    if (!(await findEligibleProviders([driver], session)).has(driver)) {
      throw new AppError(409, 'This driver is no longer available. Choose another quote.')
    }
    const claim = await claimProviderAndVehicle(driver, quote.vehicle, booking, session).catch(
      (error: unknown) => {
        if (!(error instanceof AppError)) throw error
        throw new AppError(409, 'This driver’s vehicle is no longer available. Choose another quote.')
      },
    )
    const { vehicleFare, loadingCharge, unloadingCharge, total } = quote
    const confirmed = await moveBooking(
      booking,
      {
        to: ['confirmed'],
        actor: 'customer',
        by: customer,
        changes: {
          ...claim,
          confirmedPrice: {
            vehicleFare,
            loadingCharge,
            unloadingCharge,
            total,
            source: 'quote',
            confirmedAt: now,
          },
        },
      },
      session,
    )
    quote.status = 'selected'
    await quote.save({ session })
    const others = await GoodsQuoteModel.find({
      booking: booking._id,
      status: 'active',
    })
      .select('driver')
      .session(session)
    await GoodsQuoteModel.updateMany(
      { booking: booking._id, status: 'active' },
      { status: 'not_selected' },
      { session },
    )
    const saved = await saveNotifications(
      [
        {
          user: quote.driver,
          kind: 'goods',
          title: 'Your quote was selected',
          body: `You are assigned to booking ${code}.`,
          link: '/driver/goods',
        },
        ...others.map((other) => ({
          user: other.driver,
          kind: 'goods' as const,
          title: 'Another quote was chosen',
          body: `Booking ${code} was assigned to another driver.`,
          link: '/driver/goods',
        })),
      ],
      session,
    )
    return { booking: confirmed, notifications: saved }
  })
  pushNotifications(booking.notifications)
  return toCustomerBooking(booking.booking)
}

/* Complaints */

export const toComplaintView = (complaint: ComplaintDocument) => ({
  id: complaint.id as string,
  category: complaint.category,
  description: complaint.description,
  status: complaint.status,
  resolution: complaint.resolution,
  createdAt: complaint.createdAt.getTime(),
})

export async function createComplaint(customer: string, code: string, input: ComplaintInput) {
  const booking = await findGoodsBooking({ code, customer })
  const isOpen = await ComplaintModel.exists({
    goodsBooking: booking._id,
    reporter: customer,
    status: { $in: ['open', 'in_review'] },
  })
  if (isOpen) throw new AppError(409, 'We are already looking into your complaint.')
  const complaint = await ComplaintModel.create({
    ...input,
    reporter: customer,
    against: booking.driver,
    goodsBooking: booking._id,
  })
  return toComplaintView(complaint)
}

export async function listComplaints(customer: string, code: string) {
  const booking = await findGoodsBooking({ code, customer })
  const complaints = await ComplaintModel.find({ goodsBooking: booking._id, reporter: customer }).sort({
    createdAt: -1,
  })
  return complaints.map(toComplaintView)
}
