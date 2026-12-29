import { useState } from 'react'
import { useParams } from 'react-router-dom'
import { AdminDetails } from '@/components/admin/AdminDetails'
import { AdminRow } from '@/components/admin/AdminList'
import { BookingBadge } from '@/components/admin/badges'
import { ReasonSheet } from '@/components/admin/ReasonSheet'
import { RideNumbers } from '@/components/driver/RideNumbers'
import { RideStatusBadge } from '@/components/driver/RideStatusBadge'
import { RouteTimeline } from '@/components/rides/RouteTimeline'
import { Button, ButtonLink } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { DetailList } from '@/components/ui/DetailList'
import { PageHeader } from '@/components/ui/PageHeader'
import { useAdminRide, useCancelRide } from '@/hooks/useAdmin'
import { PageContainer } from '@/layouts/PageContainer'
import { formatDay, formatFullDate } from '@/lib/date'
import { LUGGAGE_LABELS } from '@/lib/driverRide'
import { formatRupees, pluralize } from '@/lib/format'
import { useUiStore } from '@/stores/ui.store'
import type { AdminRideDetails } from '@/types/admin'

export function AdminRidePage() {
  const { rideId = '' } = useParams()
  const query = useAdminRide(rideId)

  return (
    <PageContainer wide>
      <PageHeader
        title="Ride"
        description={query.data && formatDay(query.data.date)}
        backTo="/admin/rides"
      />
      <AdminDetails query={query}>{(ride) => <RideDetails ride={ride} />}</AdminDetails>
    </PageContainer>
  )
}

function RideDetails({ ride }: { ride: AdminRideDetails }) {
  return (
    <div className="grid gap-4 lg:grid-cols-2 lg:items-start">
      <div className="space-y-4">
        <Card title="Trip" action={<RideStatusBadge ride={ride} />}>
          <RouteTimeline ride={ride} via={ride.stops} />
          <div className="mt-4">
            <RideNumbers ride={ride} />
          </div>
        </Card>
        <Card title="Details">
          <DetailList
            items={[
              ['Driver', ride.driver.name],
              ['Vehicle', `${ride.vehicle.model}, ${ride.vehicle.registration}`],
              ['Fare per passenger', formatRupees(ride.farePerSeat)],
              ['Luggage', LUGGAGE_LABELS[ride.luggage]],
              ['Posted', formatFullDate(ride.createdAt)],
            ]}
          />
          {ride.instructions && (
            <p className="mt-4 border-t border-line pt-4 text-[15px]">{ride.instructions}</p>
          )}
          <ButtonLink
            to={`/admin/users/${ride.driver.id}`}
            variant="secondary"
            className="mt-4 w-full"
          >
            Open driver’s account
          </ButtonLink>
        </Card>
        {(ride.status === 'scheduled' || ride.status === 'active') && <CancelRide id={ride.id} />}
      </div>
      <Card title="Bookings">
        {ride.bookings.length === 0 ? (
          <p className="text-sm text-muted">Nobody has booked this ride.</p>
        ) : (
          <ul className="divide-y divide-line">
            {ride.bookings.map((booking) => (
              <li key={booking.id}>
                <AdminRow
                  to={`/admin/bookings/${booking.id}`}
                  title={booking.passenger.name}
                  body={`${booking.id}, ${pluralize(booking.seats, 'seat')}`}
                  badge={<BookingBadge status={booking.status} />}
                />
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  )
}

function CancelRide({ id }: { id: string }) {
  const [isOpen, setIsOpen] = useState(false)
  const showToast = useUiStore((state) => state.showToast)
  const { mutate, isPending, error, reset } = useCancelRide()

  return (
    <>
      <Button
        variant="danger"
        className="w-full"
        onClick={() => {
          reset()
          setIsOpen(true)
        }}
      >
        Cancel this ride
      </Button>
      <ReasonSheet
        open={isOpen}
        title="Cancel this ride?"
        body="Every open booking on it is cancelled too. The driver and passengers are told, and the driver sees your reason."
        confirmLabel="Cancel ride"
        loading={isPending}
        error={error}
        onConfirm={(reason) =>
          mutate(
            { id, reason },
            {
              onSuccess: () => {
                setIsOpen(false)
                showToast('Ride cancelled')
              },
            },
          )
        }
        onClose={() => setIsOpen(false)}
      />
    </>
  )
}
