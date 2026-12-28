import { DriverSummary } from '@/components/rides/DriverSummary'
import { RouteTimeline } from '@/components/rides/RouteTimeline'
import { SeatMeter } from '@/components/rides/SeatMeter'
import { ButtonLink } from '@/components/ui/Button'
import { formatRupees } from '@/lib/format'
import type { Ride } from '@/types/ride'

export function RideCard({ ride, passengers }: { ride: Ride; passengers: number }) {
  return (
    <article className="rounded-card bg-white p-4 shadow-card transition-shadow hover:shadow-raised sm:p-5">
      <div className="flex items-start justify-between gap-2">
        <RouteTimeline ride={ride} />
        <p className="shrink-0 text-right">
          <span className="block text-2xl leading-7 font-extrabold tracking-tight">
            {formatRupees(ride.farePerSeat)}
          </span>
          <span className="text-xs text-muted">Est. fare</span>
        </p>
      </div>
      <div className="my-4 border-t border-line" />
      <DriverSummary driver={ride.driver} />
      <div className="mt-4 flex items-center justify-between gap-3">
        <SeatMeter available={ride.seatsAvailable} total={ride.driver.vehicle.seats} />
        <ButtonLink to={`/rides/${ride.id}?passengers=${passengers}`}>View Ride</ButtonLink>
      </div>
    </article>
  )
}
