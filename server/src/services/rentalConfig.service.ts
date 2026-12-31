import crypto from 'node:crypto'
import type { ClientSession, Types } from 'mongoose'
import { RentalBookingModel, type RentalBookingDocument } from '../models/RentalBooking.js'
import { RentalCalendarSlotModel } from '../models/RentalCalendarSlot.js'
import { RentalOperatorProfileModel } from '../models/RentalOperatorProfile.js'
import {
  DEFAULT_RENTAL_SETTINGS,
  RentalSettingsModel,
  type RentalSettingsDocument,
} from '../models/RentalSettings.js'
import type { RentalVehicleDocument } from '../models/RentalVehicle.js'
import { AppError } from '../utils/AppError.js'
import { cancelJobByKey, registerJobHandler, scheduleJob } from './job.service.js'
import { notify } from './notification.service.js'

export const HOLD_EXPIRE_JOB_TYPE = 'rental.hold_expire'
export const OVERDUE_CHECK_JOB_TYPE = 'rental.mark_overdue'

export function generateRentalCode(): string {
  return `SR${crypto.randomBytes(4).toString('hex').toUpperCase()}`
}

export function isMongoDuplicateKey(err: unknown): boolean {
  return (
    typeof err === 'object' &&
    err !== null &&
    'code' in err &&
    (err as { code?: number }).code === 11000
  )
}

export async function getRentalSettings(): Promise<RentalSettingsDocument> {
  return RentalSettingsModel.findOneAndUpdate(
    { key: 'default' },
    { $setOnInsert: DEFAULT_RENTAL_SETTINGS },
    { upsert: true, returnDocument: 'after' },
  )
}

export function validateRentalWindow(
  startsAt: Date,
  endsAt: Date,
  settings: RentalSettingsDocument,
): void {
  const now = Date.now()
  if (startsAt.getTime() < now + settings.minNoticeHours * 3_600_000) {
    throw new AppError(
      400,
      `Bookings must start at least ${settings.minNoticeHours} hour(s) from now.`,
    )
  }
  if (endsAt.getTime() <= startsAt.getTime()) {
    throw new AppError(400, 'Return time must be after pickup time.')
  }
  const durationDays = (endsAt.getTime() - startsAt.getTime()) / (24 * 3_600_000)
  if (durationDays > settings.maxDurationDays) {
    throw new AppError(400, `Maximum rental duration is ${settings.maxDurationDays} days.`)
  }
}

export function calculateRentalPrice(
  vehicle: RentalVehicleDocument,
  startsAt: Date,
  endsAt: Date,
): { rentAmount: number; depositAmount: number; lines: Array<{ label: string; amount: number }> } {
  const rates = vehicle.rates
  if (!rates || (rates.hourly == null && rates.daily == null && rates.weekly == null)) {
    throw new AppError(400, 'Pricing has not been configured for this vehicle.')
  }

  const totalHours = Math.max(1, Math.ceil((endsAt.getTime() - startsAt.getTime()) / 3_600_000))
  const lines: Array<{ label: string; amount: number }> = []

  if (rates.weekly != null && totalHours >= 24 * 7) {
    const weeks = Math.floor(totalHours / (24 * 7))
    const remDays = Math.ceil((totalHours - weeks * 24 * 7) / 24)
    lines.push({ label: `${weeks} week(s)`, amount: Math.round(weeks * rates.weekly) })
    if (remDays > 0 && rates.daily != null) {
      lines.push({ label: `${remDays} extra day(s)`, amount: Math.round(remDays * rates.daily) })
    }
  } else if (rates.daily != null && (totalHours >= 8 || rates.hourly == null)) {
    const days = Math.max(1, Math.ceil(totalHours / 24))
    lines.push({ label: `${days} day(s)`, amount: Math.round(days * rates.daily) })
  } else if (rates.hourly != null) {
    lines.push({ label: `${totalHours} hour(s)`, amount: Math.round(totalHours * rates.hourly) })
  } else if (rates.daily != null) {
    lines.push({ label: '1 day', amount: Math.round(rates.daily) })
  }

  const rentAmount = lines.reduce((sum, l) => sum + l.amount, 0)
  return { rentAmount, depositAmount: Math.round(rates.deposit ?? 0), lines }
}

export async function findOverlappingSlot(
  vehicleId: Types.ObjectId | string,
  startsAt: Date,
  blockedUntil: Date,
  options?: { excludeBookingId?: Types.ObjectId; session?: ClientSession },
) {
  const now = new Date()
  const filter: Record<string, unknown> = {
    vehicle: vehicleId,
    startsAt: { $lt: blockedUntil },
    blockedUntil: { $gt: startsAt },
    $or: [{ expiresAt: { $exists: false } }, { expiresAt: { $gt: now } }],
  }
  if (options?.excludeBookingId) {
    filter.booking = { $ne: options.excludeBookingId }
  }
  return RentalCalendarSlotModel.findOne(filter, null, { session: options?.session })
}

export async function releaseBookingSlots(bookingId: Types.ObjectId | string): Promise<void> {
  await RentalCalendarSlotModel.deleteMany({ booking: bookingId })
  await cancelJobByKey(`rental:hold:${bookingId.toString()}`)
  await cancelJobByKey(`rental:overdue:${bookingId.toString()}`)
}

export async function getActiveOperatorProfile(userId: string) {
  const profile = await RentalOperatorProfileModel.findOne({ user: userId })
  if (!profile) {
    throw new AppError(404, 'Rental operator profile not found.')
  }
  return profile
}

export function serializeBooking(booking: RentalBookingDocument, role: 'customer' | 'operator' | 'admin') {
  const showPhones = [
    'confirmed',
    'handed_over',
    'overdue',
    'returned',
    'inspected',
    'disputed',
    'closed',
  ].includes(booking.status)

  return {
    id: booking.id,
    code: booking.code,
    status: booking.status,
    vehicleId: booking.vehicle.toString(),
    vehicleName: booking.vehicleName,
    categoryKey: booking.categoryKey,
    pickup: booking.pickup,
    destination: booking.destination,
    startsAt: booking.startsAt.getTime(),
    endsAt: booking.endsAt.getTime(),
    passengers: booking.passengers,
    rentAmount: booking.rentAmount,
    depositAmount: booking.depositAmount,
    depositRefundedAmount: booking.depositRefundedAmount,
    depositRetainedAmount: booking.depositRetainedAmount,
    cancellationFee: booking.cancellationFee,
    cancellationReason: booking.cancellationReason,
    termsVersion: booking.termsVersion,
    holdExpiresAt: booking.holdExpiresAt?.getTime(),
    chauffeur:
      showPhones && booking.chauffeurName
        ? { name: booking.chauffeurName, phone: booking.chauffeurPhone }
        : undefined,
    conditionReports: booking.conditionReports.map((c) => ({
      stage: c.stage,
      odometerKm: c.odometerKm,
      fuelPercent: c.fuelPercent,
      notes: c.notes,
      photoIds: c.photoIds.map((id) => id.toString()),
      isAgreed: c.isAgreed,
      customerComment: c.customerComment,
      recordedAt: c.recordedAt.getTime(),
    })),
    claims: booking.claims.map((cl) => ({
      id: cl.id,
      description: cl.description,
      amount: cl.amount,
      photoIds: cl.photoIds.map((id) => id.toString()),
      status: cl.status,
      customerResponse: cl.customerResponse,
      decidedAmount: cl.decidedAmount,
      adminReason: cl.adminReason,
      createdAt: cl.createdAt.getTime(),
    })),
    extensions: booking.extensions.map((ex) => ({
      id: ex.id,
      endsAt: ex.endsAt.getTime(),
      amount: ex.amount,
      status: ex.status,
      createdAt: ex.createdAt.getTime(),
    })),
    operatorRating: booking.operatorRating,
    vehicleRating: booking.vehicleRating,
    history: booking.history.map((h) => ({
      status: h.status,
      by: h.by,
      note: h.note,
      at: h.at.getTime(),
    })),
    ...(role === 'admin' ? { commissionPercent: booking.commissionPercent } : {}),
    createdAt: booking.createdAt.getTime(),
    updatedAt: booking.updatedAt.getTime(),
  }
}

export async function scheduleHoldExpiry(bookingId: string, runAt: Date): Promise<void> {
  await scheduleJob({
    type: HOLD_EXPIRE_JOB_TYPE,
    payload: { bookingId },
    runAt,
    uniqueKey: `rental:hold:${bookingId}`,
  })
}

export async function scheduleOverdueCheck(bookingId: string, runAt: Date): Promise<void> {
  await scheduleJob({
    type: OVERDUE_CHECK_JOB_TYPE,
    payload: { bookingId },
    runAt,
    uniqueKey: `rental:overdue:${bookingId}`,
  })
}

registerJobHandler(HOLD_EXPIRE_JOB_TYPE, async (payload) => {
  const bookingId = String(payload.bookingId ?? '')
  if (!bookingId) return
  const updated = await RentalBookingModel.findOneAndUpdate(
    { _id: bookingId, status: 'pending_payment' },
    {
      $set: { status: 'expired' },
      $push: {
        history: { status: 'expired', by: 'system', note: 'Payment hold expired.', at: new Date() },
      },
    },
    { returnDocument: 'after' },
  )
  if (!updated) return
  await RentalCalendarSlotModel.deleteMany({ booking: updated._id })
  await notify([
    {
      user: updated.customer,
      kind: 'rental',
      title: 'Rental hold expired',
      body: `Booking ${updated.code} expired because payment was not completed in time.`,
      link: `/rental/bookings/${updated.code}`,
    },
  ])
})

registerJobHandler(OVERDUE_CHECK_JOB_TYPE, async (payload) => {
  const bookingId = String(payload.bookingId ?? '')
  if (!bookingId) return
  const updated = await RentalBookingModel.findOneAndUpdate(
    { _id: bookingId, status: 'handed_over' },
    {
      $set: { status: 'overdue' },
      $push: {
        history: { status: 'overdue', by: 'system', note: 'Return time passed.', at: new Date() },
      },
    },
    { returnDocument: 'after' },
  )
  if (!updated) return
  await notify([
    {
      user: updated.customer,
      kind: 'rental',
      title: 'Rental return overdue',
      body: `Please coordinate return of ${updated.vehicleName} (${updated.code}).`,
      link: `/rental/bookings/${updated.code}`,
    },
    {
      user: updated.operatorUser,
      kind: 'rental',
      title: 'Rental return overdue',
      body: `Booking ${updated.code} has passed its scheduled return time.`,
      link: `/rental/operator/bookings/${updated.code}`,
    },
  ])
})
