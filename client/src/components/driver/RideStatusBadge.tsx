import { Badge, type Tone } from '@/components/ui/Badge'
import { isLate } from '@/lib/driverRide'
import type { DriverRide, DriverRideStatus } from '@/types/driver'

const STATUS: Record<DriverRideStatus, { label: string; tone: Tone }> = {
  scheduled: { label: 'Upcoming', tone: 'green' },
  active: { label: 'On the road', tone: 'amber' },
  completed: { label: 'Completed', tone: 'grey' },
  cancelled: { label: 'Cancelled', tone: 'red' },
}

export function RideStatusBadge({ ride }: { ride: DriverRide }) {
  if (isLate(ride)) return <Badge tone="amber">Departure time passed</Badge>
  const { label, tone } = STATUS[ride.status]
  return <Badge tone={tone}>{label}</Badge>
}
