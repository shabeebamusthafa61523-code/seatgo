import { Star } from 'lucide-react'
import { DriverPhoto } from '@/components/rides/DriverPhoto'
import type { Driver } from '@/types/ride'

export function Rating({ value }: { value: number }) {
  return (
    <span className="inline-flex items-center gap-1 text-sm font-bold tabular-nums">
      <Star className="size-4 fill-accent text-accent" aria-hidden />
      <span className="sr-only">Rated</span>
      {/* The lowest rating is 1, so 0 means that nobody has rated this person. */}
      {value > 0 ? value.toFixed(1) : 'New'}
    </span>
  )
}

export function DriverSummary({ driver }: { driver: Driver }) {
  return (
    <div className="flex min-w-0 items-center gap-3">
      <DriverPhoto driver={driver} />
      <div className="min-w-0">
        <p className="flex items-center gap-2">
          <span className="truncate font-bold">{driver.name}</span>
          <Rating value={driver.rating} />
        </p>
        <p className="truncate text-sm text-muted">
          {driver.vehicle.model}, {driver.vehicle.colour.toLowerCase()}
        </p>
      </div>
    </div>
  )
}
