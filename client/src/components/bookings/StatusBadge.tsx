import { Badge, type Tone } from '@/components/ui/Badge'
import type { Booking, BookingStatus } from '@/types/booking'

const STATUS: Record<BookingStatus, { label: string; tone: Tone }> = {
  requested: { label: 'Awaiting driver', tone: 'amber' },
  confirmed: { label: 'Confirmed', tone: 'green' },
  completed: { label: 'Completed', tone: 'grey' },
  cancelled: { label: 'Cancelled', tone: 'red' },
}

const ON_THE_ROAD: (typeof STATUS)[BookingStatus] = { label: 'On the road', tone: 'amber' }

export function StatusBadge({ booking }: { booking: Booking }) {
  const { status, rideStatus } = booking
  const { label, tone } =
    status === 'confirmed' && rideStatus === 'active' ? ON_THE_ROAD : STATUS[status]
  return <Badge tone={tone}>{label}</Badge>
}
