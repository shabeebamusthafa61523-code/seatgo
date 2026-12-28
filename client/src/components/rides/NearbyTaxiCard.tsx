import { Link } from 'react-router-dom'
import { DriverPhoto } from '@/components/rides/DriverPhoto'
import { Rating } from '@/components/rides/DriverSummary'
import { getPlace } from '@/data/places'
import { formatDay, formatTime, today } from '@/lib/date'
import { formatRupees, pluralize } from '@/lib/format'
import type { Ride } from '@/types/ride'

export function NearbyTaxiCard({ ride }: { ride: Ride }) {
  const { id, driver, to, date, departure, seatsAvailable, farePerSeat } = ride
  return (
    <Link
      to={`/rides/${id}`}
      className="flex items-center gap-3 rounded-card bg-white p-4 shadow-card transition hover:shadow-raised active:scale-[0.99]"
    >
      <DriverPhoto driver={driver} className="size-14" />
      <span className="min-w-0 flex-1">
        <span className="block truncate font-bold">To {getPlace(to).name}</span>
        <span className="block truncate text-sm text-muted">{driver.vehicle.model}</span>
        <span className="mt-0.5 flex items-center gap-2">
          <Rating value={driver.rating} />
          <span className="text-sm font-semibold text-primary-dark">
            {pluralize(seatsAvailable, 'seat')} left
          </span>
        </span>
      </span>
      <span className="shrink-0 text-right">
        <span className="block font-bold tabular-nums">{formatTime(departure)}</span>
        {date !== today() && <span className="block text-xs text-muted">{formatDay(date)}</span>}
        <span className="mt-1 block text-sm font-semibold text-muted">
          {formatRupees(farePerSeat)}
        </span>
      </span>
    </Link>
  )
}
