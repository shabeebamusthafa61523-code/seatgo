import { Badge, type Tone } from '@/components/ui/Badge'
import type { BookingStatus } from '@/types/booking'

const STATUS: Record<BookingStatus, { label: string; tone: Tone }> = {
  requested: { label: 'Awaiting driver', tone: 'amber' },
  confirmed: { label: 'Confirmed', tone: 'green' },
  completed: { label: 'Completed', tone: 'grey' },
  cancelled: { label: 'Cancelled', tone: 'red' },
}

export function StatusBadge({ status }: { status: BookingStatus }) {
  const { label, tone } = STATUS[status]
  return <Badge tone={tone}>{label}</Badge>
}
