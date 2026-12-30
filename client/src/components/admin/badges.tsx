import { Badge, type Tone } from '@/components/ui/Badge'
import type { AdminBookingStatus, DriverDocument, UserStatus } from '@/types/admin'
import type { ComplaintStatus } from '@/types/goods'

type Statuses<Status extends string> = Record<Status, { label: string; tone: Tone }>

const BOOKING: Statuses<AdminBookingStatus> = {
  requested: { label: 'Awaiting driver', tone: 'amber' },
  confirmed: { label: 'Confirmed', tone: 'green' },
  rejected: { label: 'Rejected', tone: 'red' },
  completed: { label: 'Completed', tone: 'grey' },
  cancelled: { label: 'Cancelled', tone: 'red' },
}

const USER: Statuses<UserStatus> = {
  active: { label: 'Active', tone: 'green' },
  suspended: { label: 'Suspended', tone: 'red' },
}

const DOCUMENT: Statuses<DriverDocument['status']> = {
  pending: { label: 'To check', tone: 'amber' },
  approved: { label: 'Approved', tone: 'green' },
  rejected: { label: 'Rejected', tone: 'red' },
}

const COMPLAINT: Statuses<ComplaintStatus> = {
  open: { label: 'New', tone: 'amber' },
  in_review: { label: 'Being looked at', tone: 'amber' },
  resolved: { label: 'Resolved', tone: 'green' },
  dismissed: { label: 'Dismissed', tone: 'grey' },
}

export const BookingBadge = ({ status }: { status: AdminBookingStatus }) => (
  <Badge tone={BOOKING[status].tone}>{BOOKING[status].label}</Badge>
)
export const UserBadge = ({ status }: { status: UserStatus }) => (
  <Badge tone={USER[status].tone}>{USER[status].label}</Badge>
)
export const DocumentBadge = ({ status }: { status: DriverDocument['status'] }) => (
  <Badge tone={DOCUMENT[status].tone}>{DOCUMENT[status].label}</Badge>
)
export const ComplaintBadge = ({ status }: { status: ComplaintStatus }) => (
  <Badge tone={COMPLAINT[status].tone}>{COMPLAINT[status].label}</Badge>
)
