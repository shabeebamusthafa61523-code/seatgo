import type { ClientSession } from 'mongoose'
import {
  GoodsBookingModel,
  type GoodsActor,
  type GoodsBooking,
  type GoodsBookingDocument,
  type GoodsStatus,
  type PreviousAssignment,
} from '../models/GoodsBooking.js'
import { GoodsQuoteModel } from '../models/GoodsQuote.js'
import { AppError } from '../utils/AppError.js'

type Moves = Partial<Record<GoodsStatus, readonly GoodsActor[]>>

/** Until pickup, a driver who gives up a job returns it to other drivers instead of ending it. */
const BEFORE_PICKUP: Moves = {
  cancelled: ['customer', 'admin'],
  requested: ['driver'],
  quotation_pending: ['driver'],
}

/** Every allowed change of status, and who may make it. Anything not listed is refused. */
const TRANSITIONS: Record<GoodsStatus, Moves> = {
  requested: { confirmed: ['driver'], cancelled: ['customer', 'admin'] },
  quotation_pending: { quotation_received: ['driver'], cancelled: ['customer', 'admin'] },
  quotation_received: {
    // The last quote was withdrawn.
    quotation_pending: ['driver'],
    confirmed: ['customer'],
    cancelled: ['customer', 'admin'],
  },
  confirmed: { driver_assigned: ['driver'], ...BEFORE_PICKUP },
  driver_assigned: { driver_arrived: ['driver'], ...BEFORE_PICKUP },
  driver_arrived: { goods_picked_up: ['driver'], ...BEFORE_PICKUP },
  // The goods are on the vehicle, so only an admin can stop it now.
  goods_picked_up: { in_transit: ['driver'], delivered: ['admin'], cancelled: ['admin'] },
  in_transit: { delivered: ['driver', 'admin'], cancelled: ['admin'] },
  delivered: { completed: ['customer', 'admin'] },
  completed: {},
  cancelled: {},
}

/** Drivers can still answer these. */
export const OPEN_STATUSES: GoodsStatus[] = ['requested', 'quotation_pending', 'quotation_received']
/** A driver is committed to these. */
export const JOB_STATUSES: GoodsStatus[] = [
  'confirmed',
  'driver_assigned',
  'driver_arrived',
  'goods_picked_up',
  'in_transit',
  'delivered',
]

const readable = (status: GoodsStatus) => status.replaceAll('_', ' ')

export function canMove(from: GoodsStatus, to: GoodsStatus, actor: GoodsActor): boolean {
  return TRANSITIONS[from][to]?.includes(actor) ?? false
}

interface Move {
  /** Usually one. Accepting a fixed price passes through two at once. */
  to: [GoodsStatus, ...GoodsStatus[]]
  actor: GoodsActor
  by: string
  changes?: Partial<GoodsBooking>
  /** Takes the job away from its driver and keeps this record of it. */
  release?: PreviousAssignment
}

/**
 * The only way a booking changes status. Applies only if nobody changed the booking since it was
 * read, so of two people acting at the same moment one is refused.
 */
export async function moveBooking(
  booking: GoodsBookingDocument,
  { to, actor, by, changes, release }: Move,
  session: ClientSession,
): Promise<GoodsBookingDocument> {
  let from = booking.status
  for (const next of to) {
    if (!canMove(from, next, actor)) {
      throw new AppError(409, `This booking is ${readable(from)} and cannot become ${readable(next)}.`)
    }
    from = next
  }

  const at = new Date()
  const updated = await GoodsBookingModel.findOneAndUpdate(
    { _id: booking._id, status: booking.status, revision: booking.revision },
    {
      $set: { ...changes, status: from },
      $inc: { revision: 1 },
      $push: {
        statusHistory: { $each: to.map((status) => ({ status, at, by, actor })) },
        ...(release && { previousAssignments: release }),
      },
      ...(release && {
        $unset: { driver: 1, vehicle: 1, vehicleSnapshot: 1, confirmedPrice: 1 },
      }),
    },
    { session, returnDocument: 'after', runValidators: true },
  )
  if (!updated) throw new AppError(409, 'This booking just changed. Refresh and try again.')
  return updated
}

export async function cancelGoods(
  booking: GoodsBookingDocument,
  actor: GoodsActor,
  by: string,
  reason: string | undefined,
  session: ClientSession,
) {
  const cancelled = await moveBooking(
    booking,
    { to: ['cancelled'], actor, by, changes: { cancelledBy: actor, ...(reason && { cancelReason: reason }) } },
    session,
  )
  await GoodsQuoteModel.updateMany(
    { booking: booking._id, status: 'active' },
    { status: 'closed' },
    { session },
  )
  return cancelled
}
