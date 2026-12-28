import { CancelBookingButton } from '@/components/bookings/CancelBookingButton'
import { StatusBadge } from '@/components/bookings/StatusBadge'
import { DriverSummary } from '@/components/rides/DriverSummary'
import { RouteTimeline } from '@/components/rides/RouteTimeline'
import { ButtonLink } from '@/components/ui/Button'
import { defaultSearchDate, formatDay } from '@/lib/date'
import { formatRupees, pluralize } from '@/lib/format'
import { buildSearchPath } from '@/lib/search'
import type { Booking } from '@/types/booking'

export function BookingCard({ booking }: { booking: Booking }) {
  const { id, ride, seats, status } = booking
  const isActive = status === 'requested' || status === 'confirmed'
  const searchAgain = buildSearchPath({
    from: ride.from,
    to: ride.to,
    date: defaultSearchDate(),
    passengers: seats,
  })

  return (
    <article className="rounded-card bg-white p-4 shadow-card sm:p-5">
      <div className="mb-3 flex items-center justify-between gap-3">
        <h2 className="font-bold">{formatDay(ride.date)}</h2>
        <StatusBadge status={status} />
      </div>
      <RouteTimeline ride={ride} />
      <div className="my-4 border-t border-line" />
      <div className="flex items-center justify-between gap-3">
        <DriverSummary driver={ride.driver} />
        <p className="shrink-0 text-right">
          <span className="block font-extrabold">{formatRupees(ride.farePerSeat * seats)}</span>
          <span className="text-sm text-muted">{pluralize(seats, 'seat')}</span>
        </p>
      </div>
      <div className="mt-4 grid gap-3 min-[380px]:grid-cols-2">
        <ButtonLink to={`/bookings/${id}`} variant="secondary">
          View booking
        </ButtonLink>
        {isActive ? (
          <CancelBookingButton bookingId={id} />
        ) : (
          <ButtonLink to={searchAgain}>Book again</ButtonLink>
        )}
      </div>
    </article>
  )
}
