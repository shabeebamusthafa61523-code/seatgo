import { ArrowRight } from 'lucide-react'
import { Link } from 'react-router-dom'
import { getPlace } from '@/data/places'
import { defaultSearchDate, formatDuration } from '@/lib/date'
import { formatRupees } from '@/lib/format'
import { buildSearchPath } from '@/lib/search'
import type { RouteSummary } from '@/types/ride'

export function RouteCard({ route }: { route: RouteSummary }) {
  const { from, to, distanceKm, durationMin, fareFrom } = route
  return (
    <Link
      to={buildSearchPath({ from, to, date: defaultSearchDate(), passengers: 1 })}
      className="flex items-center gap-3 rounded-card bg-white p-4 shadow-card transition hover:shadow-raised active:scale-[0.99]"
    >
      <span className="min-w-0 flex-1">
        <span className="flex flex-wrap items-center gap-x-1.5 font-bold">
          {getPlace(from).name}
          <ArrowRight className="size-4 text-primary" aria-label="to" />
          {getPlace(to).name}
        </span>
        <span className="mt-0.5 block text-sm text-muted">
          {distanceKm} km, about {formatDuration(durationMin)}
        </span>
      </span>
      <span className="shrink-0 text-right">
        <span className="block text-xs text-muted">from</span>
        <span className="block text-lg leading-6 font-extrabold text-primary-dark">
          {formatRupees(fareFrom)}
        </span>
      </span>
    </Link>
  )
}
