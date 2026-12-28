import { DriverPhoto } from '@/components/rides/DriverPhoto'
import { Rating } from '@/components/rides/DriverSummary'
import { DetailList } from '@/components/ui/DetailList'
import { Sheet } from '@/components/ui/Sheet'
import { getPlace } from '@/data/places'
import { formatDay, formatTime, toIsoDate } from '@/lib/date'
import { formatRupees, pluralize } from '@/lib/format'
import type { BookingRequest } from '@/types/driver'

interface PassengerSheetProps {
  request: BookingRequest
  open: boolean
  onClose: () => void
}

export function PassengerSheet({ request, open, onClose }: PassengerSheetProps) {
  const { passenger, pickup, dropoff, seats, ride, status, requestedAt } = request
  return (
    <Sheet open={open} onClose={onClose} title="Passenger details">
      <div className="mb-5 flex items-center gap-4">
        <DriverPhoto driver={passenger} className="size-16" />
        <div>
          <p className="text-lg font-bold">{passenger.name}</p>
          <p className="flex items-center gap-2 text-sm text-muted">
            <Rating value={passenger.rating} />
            {pluralize(passenger.trips, 'ride')} taken
          </p>
        </div>
      </div>
      <DetailList
        items={[
          ['Phone', status === 'accepted' ? passenger.phone : 'Shown once you accept'],
          ['Route', `${getPlace(ride.from).name} to ${getPlace(ride.to).name}`],
          ['Departure', `${formatDay(ride.date)}, ${formatTime(ride.departure)}`],
          ['Pickup', pickup],
          ['Drop-off', dropoff],
          ['Seats', String(seats)],
          ['Fare', formatRupees(seats * ride.farePerSeat)],
          ['Requested', formatDay(toIsoDate(new Date(requestedAt)))],
        ]}
      />
    </Sheet>
  )
}
