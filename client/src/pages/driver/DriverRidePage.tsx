import { useState } from 'react'
import { MapPinOff } from 'lucide-react'
import { useParams } from 'react-router-dom'
import { LiveLocationShareCard } from '@/components/driver/LiveLocationShareCard'
import { RequestCard } from '@/components/driver/RequestCard'
import { RideNumbers } from '@/components/driver/RideNumbers'
import { RideStatusBadge } from '@/components/driver/RideStatusBadge'
import { RouteTimeline } from '@/components/rides/RouteTimeline'
import { Button, ButtonLink } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { ConfirmSheet } from '@/components/ui/ConfirmSheet'
import { DetailList } from '@/components/ui/DetailList'
import { PageHeader } from '@/components/ui/PageHeader'
import { Section } from '@/components/ui/Section'
import { SkeletonList } from '@/components/ui/Skeleton'
import { ErrorState, StateMessage } from '@/components/ui/StateMessage'
import { useBookingRequests, useChangeRide, useDriverRides } from '@/hooks/useDriver'
import { PageContainer } from '@/layouts/PageContainer'
import { formatDay } from '@/lib/date'
import { LUGGAGE_LABELS, canStart } from '@/lib/driverRide'
import { formatRupees, pluralize } from '@/lib/format'
import type { RideAction } from '@/services/driver.service'
import { useUiStore } from '@/stores/ui.store'
import { useLiveLocationStore } from '@/stores/liveLocation.store'
import type { BookingRequest, DriverRide, RequestStatus } from '@/types/driver'

const REQUEST_ORDER: RequestStatus[] = ['pending', 'accepted', 'rejected', 'closed']

export function DriverRidePage() {
  const { rideId } = useParams()
  const rides = useDriverRides()
  const requests = useBookingRequests()
  const error = rides.error ?? requests.error
  const ride = rides.data?.find(({ id }) => id === rideId)

  return (
    <PageContainer wide>
      <PageHeader
        title="Manage ride"
        description={ride && formatDay(ride.date)}
        backTo="/driver/rides"
      />
      {error ? (
        <ErrorState
          error={error}
          onRetry={() => {
            void rides.refetch()
            void requests.refetch()
          }}
        />
      ) : !rides.data || !requests.data ? (
        <SkeletonList count={3} itemClassName="h-52" />
      ) : !ride ? (
        <StateMessage icon={MapPinOff} title="Ride not found" body="It may have been removed.">
          <ButtonLink to="/driver/rides">My Rides</ButtonLink>
        </StateMessage>
      ) : (
        <ManageRide
          ride={ride}
          requests={requests.data
            .filter((request) => request.rideId === ride.id)
            .sort((a, b) => REQUEST_ORDER.indexOf(a.status) - REQUEST_ORDER.indexOf(b.status))}
        />
      )}
    </PageContainer>
  )
}

function ManageRide({ ride, requests }: { ride: DriverRide; requests: BookingRequest[] }) {
  return (
    <div className="grid gap-4 lg:grid-cols-2 lg:items-start lg:gap-x-10">
      <div className="space-y-4">
        <Card title="Trip" action={<RideStatusBadge ride={ride} />}>
          <RouteTimeline ride={ride} via={ride.stops} />
          <div className="mt-4">
            <RideNumbers ride={ride} />
          </div>
          <RideActions ride={ride} />
        </Card>
        {ride.status === 'active' && <LiveLocationShareCard rideId={ride.id} />}
        <Card title="Details">
          <DetailList
            items={[
              ['Vehicle', `${ride.vehicle.model}, ${ride.vehicle.registration}`],
              ['Passenger seats', String(ride.totalSeats)],
              ['Seats offered', String(ride.offeredSeats)],
              ['Fare per passenger', formatRupees(ride.farePerSeat)],
              ['Luggage', LUGGAGE_LABELS[ride.luggage]],
            ]}
          />
          {ride.instructions && (
            <p className="mt-4 border-t border-line pt-4 text-[15px]">
              <span className="mb-1 block text-sm text-muted">Instructions for passengers</span>
              {ride.instructions}
            </p>
          )}
        </Card>
      </div>
      <Section title="Passengers">
        {requests.length === 0 ? (
          <p className="rounded-card bg-white p-5 text-sm text-muted shadow-card">
            {ride.status === 'scheduled'
              ? 'No requests yet. They will appear here as passengers ask for seats.'
              : 'Nobody booked this ride.'}
          </p>
        ) : (
          <div className="space-y-3">
            {requests.map((request) => (
              <RequestCard key={request.id} request={request} />
            ))}
          </div>
        )}
      </Section>
    </div>
  )
}

interface ActionCopy {
  title: string
  body: string
  confirm: string
  dismiss: string
  done: string
}

function getCopy(action: RideAction, ride: DriverRide): ActionCopy {
  const passengers = pluralize(ride.bookedSeats, 'booked seat')
  switch (action) {
    case 'start':
      return {
        title: 'Start this ride?',
        body:
          ride.pendingRequests > 0
            ? `You have ${passengers}. ${pluralize(ride.pendingRequests, 'unanswered request')} will be closed.`
            : `You have ${passengers}.`,
        confirm: 'Start ride',
        dismiss: 'Not yet',
        done: 'Ride started. Drive safely.',
      }
    case 'complete':
      return {
        title: 'Complete this ride?',
        body: `Confirm that everyone has been dropped off. Your estimated earnings are ${formatRupees(ride.earnings)}.`,
        confirm: 'Complete ride',
        dismiss: 'Not yet',
        done: 'Ride completed',
      }
    case 'cancel':
      return {
        title: 'Cancel this ride?',
        body:
          ride.bookedSeats > 0
            ? `${passengers} will be released. This cannot be undone.`
            : 'It will no longer be offered. This cannot be undone.',
        confirm: 'Cancel ride',
        dismiss: 'Keep ride',
        done: 'Ride cancelled',
      }
  }
}

function RideActions({ ride }: { ride: DriverRide }) {
  // The last action is kept while its sheet closes, so the text does not change on the way out.
  const [action, setAction] = useState<RideAction>('start')
  const [isOpen, setIsOpen] = useState(false)
  const showToast = useUiStore((state) => state.showToast)
  const { mutateAsync, isPending, error, reset } = useChangeRide()
  if (ride.status === 'completed' || ride.status === 'cancelled') return null

  const copy = getCopy(action, ride)
  const isStartable = canStart(ride)

  function ask(next: RideAction) {
    reset()
    setAction(next)
    setIsOpen(true)
  }

  async function confirm() {
    try {
      await mutateAsync({ id: ride.id, action })
      if (action === 'complete' || action === 'cancel') {
        const { activeRideId, stopSharing } = useLiveLocationStore.getState()
        if (activeRideId === ride.id) stopSharing()
      }
      setIsOpen(false)
      showToast(copy.done)
    } catch {
      // The error is shown in the sheet.
    }
  }

  return (
    <div className="mt-4">
      {ride.status === 'active' ? (
        <Button className="w-full" onClick={() => ask('complete')}>
          Complete ride
        </Button>
      ) : (
        <>
          <ButtonLink to={`/driver/rides/${ride.id}/edit`} variant="secondary" className="mb-3 w-full">
            Edit ride
          </ButtonLink>
          <div className="grid grid-cols-2 gap-3">
            <Button variant="danger" onClick={() => ask('cancel')}>
              Cancel ride
            </Button>
            <Button disabled={!isStartable} onClick={() => ask('start')}>
              Start ride
            </Button>
          </div>
          {!isStartable && (
            <p className="mt-2 text-sm text-muted">
              You can start this ride from one hour before departure.
            </p>
          )}
        </>
      )}
      <ConfirmSheet
        open={isOpen}
        title={copy.title}
        body={copy.body}
        confirmLabel={copy.confirm}
        dismissLabel={copy.dismiss}
        variant={action === 'cancel' ? 'danger' : 'primary'}
        loading={isPending}
        error={error}
        onConfirm={confirm}
        onClose={() => setIsOpen(false)}
      />
    </div>
  )
}
