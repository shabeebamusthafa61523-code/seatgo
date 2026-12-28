import { ChevronRight } from 'lucide-react'
import { Link } from 'react-router-dom'
import { RideNumbers } from '@/components/driver/RideNumbers'
import { RideStatusBadge } from '@/components/driver/RideStatusBadge'
import { RouteTimeline } from '@/components/rides/RouteTimeline'
import { formatDay } from '@/lib/date'
import { pluralize } from '@/lib/format'
import type { DriverRide } from '@/types/driver'

export function DriverRideCard({ ride }: { ride: DriverRide }) {
  return (
    <Link
      to={`/driver/rides/${ride.id}`}
      className="block rounded-card bg-white p-4 shadow-card transition hover:shadow-raised active:scale-[0.99] sm:p-5"
    >
      <span className="mb-3 flex items-center justify-between gap-3">
        <span className="font-bold">{formatDay(ride.date)}</span>
        <RideStatusBadge ride={ride} />
      </span>
      <RouteTimeline ride={ride} via={ride.stops} />
      <div className="mt-4">
        <RideNumbers ride={ride} />
      </div>
      <span className="mt-3 flex items-center justify-between text-sm font-bold text-primary-dark">
        {ride.pendingRequests > 0
          ? `${pluralize(ride.pendingRequests, 'request')} waiting for you`
          : 'View ride'}
        <ChevronRight className="size-5" aria-hidden />
      </span>
    </Link>
  )
}
