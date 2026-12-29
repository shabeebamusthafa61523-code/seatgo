import { useState } from 'react'
import { MapPin } from 'lucide-react'
import { PassengerSheet } from '@/components/driver/PassengerSheet'
import { DriverPhoto } from '@/components/rides/DriverPhoto'
import { Rating } from '@/components/rides/DriverSummary'
import { Badge, type Tone } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { ConfirmSheet } from '@/components/ui/ConfirmSheet'
import { getPlace } from '@/data/places'
import { useAnswerRequest, useCancelAccepted } from '@/hooks/useDriver'
import { formatDay, formatTime, formatTimeAgo } from '@/lib/date'
import { formatRupees, pluralize } from '@/lib/format'
import { useUiStore } from '@/stores/ui.store'
import type { BookingRequest, RequestStatus } from '@/types/driver'

const STATUS: Record<RequestStatus, { label: string; tone: Tone }> = {
  pending: { label: 'New request', tone: 'amber' },
  accepted: { label: 'Accepted', tone: 'green' },
  rejected: { label: 'Rejected', tone: 'red' },
  closed: { label: 'Closed', tone: 'grey' },
}

export function RequestCard({ request }: { request: BookingRequest }) {
  const { id, passenger, pickup, dropoff, seats, ride, status, requestedAt } = request
  const [openSheet, setOpenSheet] = useState<'passenger' | 'reject' | 'cancel' | null>(null)
  const showToast = useUiStore((state) => state.showToast)
  const { mutateAsync, isPending, error, variables } = useAnswerRequest()
  const cancellation = useCancelAccepted()
  const hasRoom = seats <= ride.availableSeats

  async function answer(accept: boolean) {
    try {
      // Awaited because this card may leave the list before the answer returns.
      await mutateAsync({ id, accept })
      showToast(accept ? `${passenger.name} is on your ride` : 'Request rejected')
    } catch {
      // The error is shown on the card.
    }
  }

  async function cancel() {
    try {
      await cancellation.mutateAsync(id)
      setOpenSheet(null)
      showToast('Booking cancelled')
    } catch {
      // The error is shown in the sheet.
    }
  }

  return (
    <article className="rounded-card bg-white p-4 shadow-card sm:p-5">
      <div className="flex items-center gap-3">
        <DriverPhoto driver={passenger} className="size-12" />
        <div className="min-w-0 flex-1">
          <h3 className="truncate font-bold">{passenger.name}</h3>
          <Rating value={passenger.rating} />
        </div>
        <p className="shrink-0 text-right">
          <span className="block text-xl leading-6 font-extrabold tracking-tight">
            {formatRupees(seats * ride.farePerSeat)}
          </span>
          <span className="text-sm text-muted">{pluralize(seats, 'seat')}</span>
        </p>
      </div>

      <div className="my-4 space-y-2.5 rounded-xl bg-canvas p-3 text-sm">
        <p className="font-bold">
          {formatDay(ride.date)}, {formatTime(ride.departure)}
        </p>
        <Point label="Pickup" town={getPlace(ride.from).name} stop={pickup} />
        <Point label="Drop-off" town={getPlace(ride.to).name} stop={dropoff} />
      </div>

      <div className="flex min-h-11 items-center justify-between gap-3">
        <span className="flex flex-wrap items-center gap-2 text-sm text-muted">
          <Badge tone={STATUS[status].tone}>{STATUS[status].label}</Badge>
          {formatTimeAgo(requestedAt)}
        </span>
        <button
          type="button"
          onClick={() => setOpenSheet('passenger')}
          className="-mr-2 min-h-11 shrink-0 px-2 text-sm font-bold text-primary-dark hover:underline"
        >
          View details
        </button>
      </div>

      {status === 'pending' && (
        <>
          {!hasRoom && (
            <p className="mt-2 text-sm font-semibold text-accent-ink">
              {ride.availableSeats === 0
                ? 'This ride is full.'
                : `Only ${pluralize(ride.availableSeats, 'seat')} left on this ride.`}
            </p>
          )}
          {error && openSheet === null && (
            <p role="alert" className="mt-2 text-sm font-semibold text-danger">
              {error.message}
            </p>
          )}
          <div className="mt-3 grid grid-cols-2 gap-3">
            <Button variant="secondary" disabled={isPending} onClick={() => setOpenSheet('reject')}>
              Reject
            </Button>
            <Button
              loading={isPending && variables?.accept}
              disabled={!hasRoom || isPending}
              onClick={() => answer(true)}
            >
              Accept
            </Button>
          </div>
        </>
      )}

      {status === 'accepted' && ride.status === 'scheduled' && (
        <Button variant="danger" className="mt-3 w-full" onClick={() => setOpenSheet('cancel')}>
          Cancel booking
        </Button>
      )}

      <PassengerSheet
        request={request}
        open={openSheet === 'passenger'}
        onClose={() => setOpenSheet(null)}
      />
      <ConfirmSheet
        open={openSheet === 'reject'}
        title="Reject this request?"
        body={`${passenger.name} will need to find another taxi.`}
        confirmLabel="Reject"
        dismissLabel="Go back"
        loading={isPending}
        error={error}
        onConfirm={() => answer(false)}
        onClose={() => setOpenSheet(null)}
      />
      <ConfirmSheet
        open={openSheet === 'cancel'}
        title="Cancel this booking?"
        body={`${passenger.name} will be told, and ${pluralize(seats, 'seat')} will be offered again.`}
        confirmLabel="Cancel booking"
        dismissLabel="Keep it"
        loading={cancellation.isPending}
        error={cancellation.error}
        onConfirm={cancel}
        onClose={() => setOpenSheet(null)}
      />
    </article>
  )
}

function Point({ label, town, stop }: { label: string; town: string; stop: string }) {
  return (
    <p className="flex items-start gap-2">
      <MapPin
        className={`mt-0.5 size-4 shrink-0 ${label === 'Pickup' ? 'text-primary' : 'text-accent-ink'}`}
        aria-hidden
      />
      <span>
        <span className="text-muted">{label}: </span>
        <span className="font-semibold">
          {stop}, {town}
        </span>
      </span>
    </p>
  )
}
