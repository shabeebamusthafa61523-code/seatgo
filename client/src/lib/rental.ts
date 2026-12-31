import type { Tone } from '@/components/ui/Badge'
import { formatDateTime } from '@/lib/goods'
import { formatPeriod } from '@/lib/dateTime'
import type {
  CalendarBlock,
  DamageClaim,
  PaymentRecord,
  RentalListing,
  RentalStatus,
  RentalVehicleStatus,
} from '@/types/rental'

/** Self-drive waits for legal approval, so a vehicle without a chauffeur is never offered. */
export const canBeHired = ({ hasChauffeur }: Pick<RentalListing, 'hasChauffeur'>) => hasChauffeur

export const RENTAL_LABELS: Record<RentalStatus, string> = {
  pending_payment: 'Waiting for payment',
  pending_approval: 'Waiting for the operator',
  confirmed: 'Confirmed',
  handed_over: 'On the trip',
  overdue: 'Late',
  returned: 'Returned',
  inspected: 'Checked',
  disputed: 'Damage claim open',
  closed: 'Closed',
  expired: 'Expired',
  declined: 'Declined',
  cancelled: 'Cancelled',
  no_show: 'Customer did not come',
}
export const RENTAL_TONES: Record<RentalStatus, Tone> = {
  pending_payment: 'amber',
  pending_approval: 'amber',
  confirmed: 'green',
  handed_over: 'green',
  overdue: 'red',
  returned: 'amber',
  inspected: 'green',
  disputed: 'red',
  closed: 'grey',
  expired: 'grey',
  declined: 'red',
  cancelled: 'red',
  no_show: 'red',
}
export const RENTAL_HELP: Record<RentalStatus, string> = {
  pending_payment: 'The vehicle is held for you until you have paid.',
  pending_approval: 'The operator is looking at your request. You get everything back if they decline.',
  confirmed: 'Your vehicle and chauffeur are booked.',
  handed_over: 'Have a good trip.',
  overdue: 'The return time has passed. Call the operator, or ask for more time.',
  returned: 'The operator is checking the vehicle.',
  inspected: 'The check is done. Your deposit is being settled.',
  disputed: 'There is a damage claim. Read it and answer below.',
  closed: 'This rental is finished.',
  expired: 'It was not paid in time. Nothing was charged.',
  declined: 'The operator could not take it. You get everything back.',
  cancelled: 'This booking was cancelled.',
  no_show: 'The operator reported that nobody came to the pickup.',
}
const OVER: RentalStatus[] = ['closed', 'expired', 'declined', 'cancelled', 'no_show']
export const isRentalOver = (status: RentalStatus) => OVER.includes(status)

export const VEHICLE_LOOKS: Record<RentalVehicleStatus, { label: string; tone: Tone }> = {
  draft: { label: 'Not sent', tone: 'grey' },
  pending: { label: 'Being checked', tone: 'amber' },
  approved: { label: 'Approved', tone: 'green' },
  rejected: { label: 'Not approved', tone: 'red' },
  paused: { label: 'Paused', tone: 'grey' },
  suspended: { label: 'Suspended', tone: 'red' },
}

export const PAYMENT_KINDS: Record<PaymentRecord['kind'], string> = {
  rent: 'Rent',
  deposit: 'Deposit',
  extension: 'Extra time',
  extra: 'Extra charge',
  refund: 'Refund',
  deposit_return: 'Deposit given back',
  damage: 'Kept for damage',
}
export const PAYMENT_STATES: Record<PaymentRecord['status'], string> = {
  pending: 'Not finished',
  paid: 'Paid',
  failed: 'Failed',
  refunded: 'Paid back',
}
export const CLAIM_STATES: Record<DamageClaim['status'], string> = {
  submitted: 'Waiting for the customer',
  accepted: 'Accepted by the customer',
  contested: 'Waiting for SeatGo',
  decided: 'Decided',
  withdrawn: 'Withdrawn',
}
export const REFUND_STATES = {
  requested: 'Asked for',
  approved: 'Approved',
  paid: 'Paid back',
  rejected: 'Rejected',
}
export const DEPOSIT_STATES = {
  due: 'To be paid',
  held: 'Held',
  returned: 'Given back',
  partly_kept: 'Partly kept',
  none: 'None',
}
export const RENTAL_TOPICS = {
  safety: 'Safety',
  behaviour: 'Behaviour',
  vehicle: 'The vehicle',
  price: 'Price or refund',
  damage: 'A damage claim',
  delay: 'Delay',
  other: 'Something else',
}
export const TRANSMISSIONS = [
  { value: 'manual', label: 'Manual' },
  { value: 'automatic', label: 'Automatic' },
]
export const FUELS = [
  { value: 'petrol', label: 'Petrol' },
  { value: 'diesel', label: 'Diesel' },
  { value: 'cng', label: 'CNG' },
  { value: 'electric', label: 'Electric' },
  { value: 'hybrid', label: 'Hybrid' },
]
export const CHECKLIST = [
  { value: 'papers', label: 'Papers in the vehicle' },
  { value: 'spare_tyre', label: 'Spare tyre and jack' },
  { value: 'first_aid', label: 'First-aid kit' },
  { value: 'triangle', label: 'Warning triangle' },
  { value: 'lights', label: 'Lights work' },
  { value: 'clean', label: 'Clean inside' },
]
export const BLOCK_KINDS: Record<CalendarBlock['kind'], string> = {
  booking: 'Booking',
  hold: 'Held for a payment',
  maintenance: 'Maintenance',
  manual: 'Blocked',
}

export const formatTrip = (startsAt: number, endsAt: number) =>
  `${formatDateTime(startsAt)} to ${formatDateTime(endsAt)} (${formatPeriod(startsAt, endsAt)})`

type Period = Pick<CalendarBlock, 'startsAt' | 'endsAt'>

/** One period may start at the moment another ends. The API has the final word. */
export const findConflict = <Item extends Period>(blocks: Item[], { startsAt, endsAt }: Period) =>
  blocks.find((block) => block.startsAt < endsAt && startsAt < block.endsAt)
