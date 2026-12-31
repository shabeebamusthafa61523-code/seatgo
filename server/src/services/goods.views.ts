import type { Types } from 'mongoose'
import type { GoodsBookingDocument, GoodsLocation, GoodsStatus } from '../models/GoodsBooking.js'
import type { GoodsQuoteDocument } from '../models/GoodsQuote.js'
import { UserModel } from '../models/User.js'
import { JOB_STATUSES, OPEN_STATUSES } from './goodsStatus.js'
import { formatPhone } from './profile.service.js'

/** Enough to decide on a job. The address and pin come once the job is theirs. */
const toAreaView = ({ place, locality, district }: GoodsLocation) => ({ place, locality, district })

const toLocationView = (location: GoodsLocation) => ({
  ...toAreaView(location),
  address: location.address,
  pin: location.pin && {
    lat: location.pin.coordinates[1]!,
    lng: location.pin.coordinates[0]!,
  },
})

/** An estimate and an agreed price are never mixed: `kind` says which one the total is. */
function toPriceView({ estimate, confirmedPrice }: GoodsBookingDocument) {
  if (confirmedPrice) {
    const { vehicleFare, loadingCharge, unloadingCharge, total, source, confirmedAt } = confirmedPrice
    return {
      kind: 'confirmed' as const,
      vehicleFare,
      loadingCharge,
      unloadingCharge,
      total,
      source,
      confirmedAt: confirmedAt.getTime(),
    }
  }
  if (estimate) {
    const { distanceKm, vehicleFare, loadingCharge, unloadingCharge, total } = estimate
    return {
      kind: 'estimated' as const,
      distanceKm,
      vehicleFare,
      loadingCharge,
      unloadingCharge,
      total,
    }
  }
  return { kind: 'quotation_required' as const }
}

const toShared = (booking: GoodsBookingDocument) => ({
  id: booking.code,
  status: booking.status,
  timing: booking.timing,
  pickupAt: booking.pickupAt.getTime(),
  openUntil: booking.openUntil.getTime(),
  /** Nobody answered in time. The customer can cancel it and book again. */
  isExpired: OPEN_STATUSES.includes(booking.status) && booking.openUntil.getTime() <= Date.now(),
  goods: {
    type: booking.goods.type,
    description: booking.goods.description,
    weightKg: booking.goods.weightKg,
    itemCount: booking.goods.itemCount,
    dimensions: booking.goods.dimensions && {
      lengthCm: booking.goods.dimensions.lengthCm,
      widthCm: booking.goods.dimensions.widthCm,
      heightCm: booking.goods.dimensions.heightCm,
    },
    /** File IDs. Links are requested one at a time and are temporary. */
    photoIds: booking.goods.photos.map(String),
  },
  vehicleCategory: { key: booking.vehicleCategory.key, name: booking.vehicleCategory.name },
  loadingAssistance: booking.loadingAssistance,
  unloadingAssistance: booking.unloadingAssistance,
  pricingMode: booking.pricingMode,
  price: toPriceView(booking),
  createdAt: booking.createdAt.getTime(),
  updatedAt: booking.updatedAt.getTime(),
})

const toOutcome = (booking: GoodsBookingDocument) => ({
  vehicle: booking.vehicleSnapshot && {
    model: booking.vehicleSnapshot.model,
    registration: booking.vehicleSnapshot.registration,
    maxLoadKg: booking.vehicleSnapshot.maxLoadKg,
  },
  history: booking.statusHistory.map(({ status, at, actor }) => ({
    status,
    at: at.getTime(),
    actor,
  })),
  proof: { photoIds: booking.proof.photos.map(String), note: booking.proof.note },
  deliveryConfirmation: booking.deliveryConfirmation && {
    method: booking.deliveryConfirmation.method,
    at: booking.deliveryConfirmation.at.getTime(),
  },
  receiptConfirmedAt: booking.receiptConfirmedAt?.getTime(),
  cancelledBy: booking.cancelledBy,
  cancelReason: booking.cancelReason,
})

export async function findUsers(ids: Types.ObjectId[]) {
  const users = await UserModel.find({ _id: { $in: ids } }).select('name phone photoUrl')
  return new Map(users.map((user) => [user.id as string, user]))
}

/** Phone numbers are shared only while there is a job to talk about. */
const isJob = (status: GoodsStatus) => JOB_STATUSES.includes(status)

export async function toCustomerBookings(bookings: GoodsBookingDocument[]) {
  const drivers = await findUsers(
    bookings.flatMap(({ driver, previousAssignments }) => [
      ...(driver ? [driver] : []),
      ...previousAssignments.map((assignment) => assignment.driver),
    ]),
  )
  return bookings.map((booking) => {
    const driver = booking.driver && drivers.get(booking.driver.toString())
    return {
      ...toShared(booking),
      ...toOutcome(booking),
      instructions: booking.instructions,
      pickup: toLocationView(booking.pickup),
      delivery: toLocationView(booking.delivery),
      contact: { name: booking.contact.name, phone: formatPhone(booking.contact.phone) },
      driver: booking.driver && {
        id: booking.driver.toString(),
        name: driver?.name ?? 'Former driver',
        photoUrl: driver?.photoUrl,
        phone: driver && isJob(booking.status) ? formatPhone(driver.phone) : undefined,
      },
      previousDrivers: booking.previousAssignments.map((assignment) => ({
        id: assignment.driver.toString(),
        name: drivers.get(assignment.driver.toString())?.name ?? 'Former driver',
        total: assignment.confirmedPrice?.total,
        cancelledAt: assignment.cancelledAt.getTime(),
        reason: assignment.reason,
      })),
    }
  })
}

export function toQuoteView(quote: GoodsQuoteDocument) {
  const isExpired = quote.status === 'active' && quote.expiresAt.getTime() <= Date.now()
  return {
    id: quote.id as string,
    vehicleId: quote.vehicle.toString(),
    vehicleFare: quote.vehicleFare,
    loadingCharge: quote.loadingCharge,
    unloadingCharge: quote.unloadingCharge,
    total: quote.total,
    note: quote.note,
    expiresAt: quote.expiresAt.getTime(),
    status: isExpired ? ('expired' as const) : quote.status,
    createdAt: quote.createdAt.getTime(),
  }
}

/** A booking as drivers see it before it is theirs: no name, phone number, address
 * or handling instructions. */
export function toRequestView(booking: GoodsBookingDocument, ownQuote?: GoodsQuoteDocument) {
  return {
    ...toShared(booking),
    pickup: toAreaView(booking.pickup),
    delivery: toAreaView(booking.delivery),
    quote: ownQuote && toQuoteView(ownQuote),
  }
}

export function toJobView(booking: GoodsBookingDocument) {
  const isCurrent = isJob(booking.status)
  const show = isCurrent ? toLocationView : toAreaView
  return {
    ...toShared(booking),
    ...toOutcome(booking),
    instructions: isCurrent ? booking.instructions : undefined,
    pickup: show(booking.pickup),
    delivery: show(booking.delivery),
    customer: {
      name: booking.contact.name,
      phone: isCurrent ? formatPhone(booking.contact.phone) : undefined,
    },
  }
}

/** For lists. As with rides, contact details are only on the page of one booking. */
export async function toAdminRows(bookings: GoodsBookingDocument[]) {
  const drivers = await findUsers(bookings.flatMap(({ driver }) => driver ?? []))
  return bookings.map((booking) => ({
    id: booking.code,
    status: booking.status,
    pricingMode: booking.pricingMode,
    price: toPriceView(booking),
    pickup: toAreaView(booking.pickup),
    delivery: toAreaView(booking.delivery),
    goodsType: booking.goods.type,
    vehicleCategory: { key: booking.vehicleCategory.key, name: booking.vehicleCategory.name },
    customer: { id: booking.customer.toString(), name: booking.contact.name },
    driver: booking.driver && {
      id: booking.driver.toString(),
      name: drivers.get(booking.driver.toString())?.name ?? 'Former driver',
    },
    pickupAt: booking.pickupAt.getTime(),
    createdAt: booking.createdAt.getTime(),
  }))
}
