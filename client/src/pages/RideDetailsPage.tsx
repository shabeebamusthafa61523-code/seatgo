import { useState } from 'react'
import { useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { DriverPhoto } from '@/components/rides/DriverPhoto'
import { Rating } from '@/components/rides/DriverSummary'
import { FareBreakdown } from '@/components/rides/FareBreakdown'
import { RouteMap } from '@/components/rides/RouteMap'
import { RouteTimeline } from '@/components/rides/RouteTimeline'
import { SeatMeter } from '@/components/rides/SeatMeter'
import { StopPicker } from '@/components/rides/StopPicker'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { DetailList } from '@/components/ui/DetailList'
import { PageHeader } from '@/components/ui/PageHeader'
import { SkeletonList } from '@/components/ui/Skeleton'
import { ErrorState } from '@/components/ui/StateMessage'
import { Stepper } from '@/components/ui/Stepper'
import { getPlace } from '@/data/places'
import { useCreateBooking } from '@/hooks/useBookings'
import { useRide } from '@/hooks/useRides'
import { PageContainer } from '@/layouts/PageContainer'
import { formatDay } from '@/lib/date'
import { formatRupees, pluralize } from '@/lib/format'
import { parsePassengers } from '@/lib/search'
import { useAuthStore } from '@/stores/auth.store'
import { useProfileStore } from '@/stores/profile.store'
import type { Driver, Ride } from '@/types/ride'

export function RideDetailsPage() {
  const { rideId = '' } = useParams()
  const { data: ride, isPending, error, refetch } = useRide(rideId)

  return (
    <PageContainer wide>
      <PageHeader
        title="Ride details"
        description={ride && formatDay(ride.date)}
        backTo="/"
      />
      {isPending ? (
        <SkeletonList count={3} itemClassName="h-52" />
      ) : error ? (
        <ErrorState error={error} onRetry={refetch} />
      ) : (
        <RideBooking ride={ride} />
      )}
    </PageContainer>
  )
}

function RideBooking({ ride }: { ride: Ride }) {
  const navigate = useNavigate()
  const { pathname, search } = useLocation()
  const [params] = useSearchParams()
  const isSignedIn = useAuthStore(({ user }) => user !== null)
  const { name, phone } = useProfileStore((state) => state.info)
  const [wantedSeats, setWantedSeats] = useState(() => parsePassengers(params.get('passengers')))
  const [pickup, setPickup] = useState(getPlace(ride.from).stops[0])
  const [dropoff, setDropoff] = useState(getPlace(ride.to).stops[0])
  const { mutate, isPending, error } = useCreateBooking()

  const isFull = ride.seatsAvailable === 0
  const seats = Math.max(1, Math.min(wantedSeats, ride.seatsAvailable))

  function requestSeat() {
    if (!isSignedIn) {
      void navigate('/login', { state: { from: pathname + search } })
      return
    }
    mutate(
      { rideId: ride.id, seats, pickup, dropoff, passenger: { name, phone } },
      { onSuccess: (booking) => navigate(`/bookings/${booking.id}`, { replace: true }) },
    )
  }

  const bookingAction = (
    <>
      {error && (
        <p role="alert" className="mb-2 text-sm font-semibold text-danger">
          {error.message}
        </p>
      )}
      <div className="flex items-center justify-between gap-4">
        <p>
          <span className="block text-2xl leading-7 font-extrabold tracking-tight">
            {formatRupees(ride.farePerSeat * seats)}
          </span>
          <span className="text-sm text-muted">{pluralize(seats, 'seat')}, estimated</span>
        </p>
        <Button
          loading={isPending}
          disabled={isFull}
          onClick={requestSeat}
          className="min-h-14 flex-1 text-base sm:max-w-xs"
        >
          {isFull ? 'Fully booked' : 'Request Seat'}
        </Button>
      </div>
    </>
  )

  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_400px] lg:items-start lg:gap-6">
      <div className="space-y-4">
        <RouteMap ride={ride} />
        <Card>
          <RouteTimeline ride={ride} pickup={pickup} dropoff={dropoff} />
        </Card>
        <DriverCard driver={ride.driver} />
        <Card title="Vehicle">
          <DetailList
            items={[
              ['Model', ride.driver.vehicle.model],
              ['Colour', ride.driver.vehicle.colour],
              ['Number plate', ride.driver.vehicle.plate],
              ['Type', `${ride.driver.vehicle.type}, ${ride.driver.vehicle.seats} passenger seats`],
            ]}
          />
        </Card>
      </div>

      <div className="space-y-4 lg:sticky lg:top-24">
        <Card title="Pickup and drop-off">
          <div className="space-y-4">
            <StopPicker
              label={`Pickup in ${getPlace(ride.from).name}`}
              stops={getPlace(ride.from).stops}
              value={pickup}
              onChange={setPickup}
            />
            <StopPicker
              label={`Drop-off in ${getPlace(ride.to).name}`}
              stops={getPlace(ride.to).stops}
              value={dropoff}
              onChange={setDropoff}
            />
          </div>
        </Card>
        <Card title="Seats">
          <div className="flex items-center justify-between gap-3">
            <SeatMeter available={ride.seatsAvailable} total={ride.driver.vehicle.seats} />
            {!isFull && (
              <Stepper
                label="Seats to request"
                value={seats}
                max={ride.seatsAvailable}
                onChange={setWantedSeats}
              />
            )}
          </div>
        </Card>
        <Card title="Fare">
          <FareBreakdown ride={ride} seats={seats} />
        </Card>
        <div className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-white px-4 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] sm:px-6 lg:static lg:rounded-card lg:border-0 lg:p-5 lg:shadow-card">
          {bookingAction}
        </div>
      </div>
    </div>
  )
}

function DriverCard({ driver }: { driver: Driver }) {
  return (
    <Card title="Driver">
      <div className="mb-4 flex items-center gap-4">
        <DriverPhoto driver={driver} className="size-16" />
        <div>
          <p className="text-lg font-bold">{driver.name}</p>
          <Rating value={driver.rating} />
        </div>
      </div>
      <DetailList
        items={[
          ['Trips completed', driver.trips.toLocaleString('en-IN')],
          ['Driving for', pluralize(driver.yearsDriving, 'year')],
          ['Speaks', driver.languages.join(', ')],
        ]}
      />
    </Card>
  )
}
