import { formatRupees, pluralize } from '@/lib/format'
import type { Ride } from '@/types/ride'

export function FareBreakdown({ ride, seats }: { ride: Ride; seats: number }) {
  const rows = [
    ['Base fare', formatRupees(ride.baseFare)],
    [`Distance, ${ride.distanceKm} km`, formatRupees(ride.distanceFare)],
    ['Fare per seat', formatRupees(ride.farePerSeat)],
    ['Seats', `× ${seats}`],
  ]
  return (
    <>
      <dl className="space-y-2.5 text-[15px]">
        {rows.map(([label, amount]) => (
          <div key={label} className="flex justify-between gap-4">
            <dt className="text-muted">{label}</dt>
            <dd className="font-semibold tabular-nums">{amount}</dd>
          </div>
        ))}
        <div className="flex justify-between gap-4 border-t border-line pt-3 text-lg font-extrabold">
          <dt>Estimated total</dt>
          <dd className="tabular-nums">{formatRupees(ride.farePerSeat * seats)}</dd>
        </div>
      </dl>
      <p className="mt-2 text-sm text-muted">
        For {pluralize(seats, 'passenger')}. Pay the driver directly after your ride.
      </p>
    </>
  )
}
