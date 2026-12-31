import { useParams } from 'react-router-dom'
import { BookingStatusPanel } from '@/components/bookings/BookingStatusPanel'
import { CancelBookingButton } from '@/components/bookings/CancelBookingButton'
import { LiveDriverLocationCard } from '@/components/bookings/LiveDriverLocationCard'
import { DriverSummary } from '@/components/rides/DriverSummary'
import { FareBreakdown } from '@/components/rides/FareBreakdown'
import { RouteTimeline } from '@/components/rides/RouteTimeline'
import { ButtonLink } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { DetailList } from '@/components/ui/DetailList'
import { PageHeader } from '@/components/ui/PageHeader'
import { SkeletonList } from '@/components/ui/Skeleton'
import { ErrorState } from '@/components/ui/StateMessage'
import { RIDES_PATH } from '@/data/services'
import { useBooking } from '@/hooks/useBookings'
import { PageContainer } from '@/layouts/PageContainer'
import { formatDay } from '@/lib/date'
import { pluralize } from '@/lib/format'
import { canCancel, type Booking } from '@/types/booking'

export function BookingPage() {
  const { bookingId = '' } = useParams()
  const { data: booking, isPending, error, refetch } = useBooking(bookingId)

  return (
    <PageContainer>
      <PageHeader
        title="Your booking"
        description={booking && `Booking ID ${booking.id}`}
        backTo="/my-rides"
      />
      {isPending ? (
        <SkeletonList count={3} itemClassName="h-40" />
      ) : error ? (
        <ErrorState error={error} onRetry={refetch} />
      ) : (
        <BookingDetails booking={booking} />
      )}
    </PageContainer>
  )
}

function BookingDetails({ booking }: { booking: Booking }) {
  const { id, ride, seats, pickup, dropoff, passenger } = booking

  return (
    <div className="space-y-4">
      <BookingStatusPanel booking={booking} />
      {booking.status === 'confirmed' && <LiveDriverLocationCard rideId={ride.id} />}
      <Card title={formatDay(ride.date)}>
        <RouteTimeline ride={ride} pickup={pickup} dropoff={dropoff} />
        <div className="my-4 border-t border-line" />
        <DriverSummary driver={ride.driver} />
        <p className="mt-3 text-sm text-muted">
          Look for number plate{' '}
          <strong className="font-bold text-ink">{ride.driver.vehicle.plate}</strong>
        </p>
      </Card>
      <Card title="Passenger">
        <DetailList
          items={[
            ['Name', passenger.name],
            ['Phone', passenger.phone],
            ['Seats', pluralize(seats, 'seat')],
          ]}
        />
      </Card>
      <Card title="Fare">
        <FareBreakdown ride={ride} seats={seats} />
      </Card>
      <div className="grid gap-3 min-[380px]:grid-cols-2">
        <ButtonLink to="/my-rides">My Rides</ButtonLink>
        {canCancel(booking) ? (
          <CancelBookingButton bookingId={id} />
        ) : (
          <ButtonLink to={RIDES_PATH} variant="secondary">
            Find another ride
          </ButtonLink>
        )}
      </div>
    </div>
  )
}
