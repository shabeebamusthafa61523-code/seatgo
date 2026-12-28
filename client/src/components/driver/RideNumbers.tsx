import { formatRupees } from '@/lib/format'
import type { DriverRide } from '@/types/driver'

/** Seats booked, seats free and what the ride should earn. */
export function RideNumbers({ ride }: { ride: DriverRide }) {
  const items = [
    ['Booked', `${ride.bookedSeats} of ${ride.offeredSeats}`],
    ['Available', ride.status === 'scheduled' ? String(ride.availableSeats) : 'Closed'],
    ['Est. earnings', formatRupees(ride.earnings)],
  ]
  return (
    <dl className="grid grid-cols-3 gap-2 rounded-xl bg-canvas p-3">
      {items.map(([label, value]) => (
        <div key={label}>
          <dt className="text-xs text-muted">{label}</dt>
          <dd className="mt-0.5 font-bold">{value}</dd>
        </div>
      ))}
    </dl>
  )
}
