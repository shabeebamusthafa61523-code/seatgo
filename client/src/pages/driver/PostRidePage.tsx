import { useId, useRef, useState, type FormEvent } from 'react'
import { flushSync } from 'react-dom'
import { useNavigate } from 'react-router-dom'
import { RouteEditor } from '@/components/driver/RouteEditor'
import { VehiclePicker } from '@/components/driver/VehiclePicker'
import { DateSelector } from '@/components/search/DateSelector'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { PageHeader } from '@/components/ui/PageHeader'
import { SelectField } from '@/components/ui/SelectField'
import { SkeletonList } from '@/components/ui/Skeleton'
import { ErrorState } from '@/components/ui/StateMessage'
import { Stepper } from '@/components/ui/Stepper'
import { TextField } from '@/components/ui/TextField'
import { getRouteSummary } from '@/data/rides'
import { usePostRide, useVehicles } from '@/hooks/useDriver'
import { PageContainer } from '@/layouts/PageContainer'
import { formatDuration } from '@/lib/date'
import {
  LUGGAGE_LABELS,
  MAX_INSTRUCTIONS,
  getDriverRoute,
  resolveSeats,
  validateRide,
} from '@/lib/driverRide'
import { formatRupees } from '@/lib/format'
import { useRideDraftStore } from '@/stores/rideDraft.store'
import { useUiStore } from '@/stores/ui.store'
import type { DriverVehicle, Luggage } from '@/types/driver'

const LUGGAGE_OPTIONS = Object.entries(LUGGAGE_LABELS).map(([value, label]) => ({ value, label }))

export function PostRidePage() {
  const { data: vehicles, error, refetch } = useVehicles()

  return (
    <PageContainer>
      <PageHeader title="Post a ride" description="Offer your empty seats" backTo="/driver" />
      {error ? (
        <ErrorState error={error} onRetry={refetch} />
      ) : !vehicles ? (
        <SkeletonList count={3} itemClassName="h-52" />
      ) : (
        <PostRideForm vehicles={vehicles} />
      )}
    </PageContainer>
  )
}

function PostRideForm({ vehicles }: { vehicles: DriverVehicle[] }) {
  const navigate = useNavigate()
  const formRef = useRef<HTMLFormElement>(null)
  const instructionsId = useId()
  const showToast = useUiStore((state) => state.showToast)
  const { draft, updateDraft, resetDraft } = useRideDraftStore()
  const [showErrors, setShowErrors] = useState(false)
  const { mutate, isPending, error: postError } = usePostRide()

  const { from, to, stops } = draft
  const { vehicle, totalSeats, offeredSeats } = resolveSeats(draft, vehicles)
  const validation = validateRide(draft, vehicles)
  const errors = showErrors ? validation.errors : {}
  const route = from && to ? getDriverRoute(from, stops, to) : null
  const suggestedFare = from && to ? getRouteSummary(from, to).fareFrom : null
  const fare = Number(draft.fare)

  function submit(event: FormEvent) {
    event.preventDefault()
    if (!validation.ride) {
      flushSync(() => setShowErrors(true))
      formRef.current?.querySelector('[data-error]')?.scrollIntoView({ block: 'center' })
      return
    }
    mutate(validation.ride, {
      onSuccess: (ride) => {
        resetDraft()
        showToast('Your ride is posted')
        void navigate(`/driver/rides/${ride.id}`, { replace: true })
      },
    })
  }

  return (
    <form ref={formRef} onSubmit={submit} noValidate className="space-y-4">
      <Card title="Route">
        <RouteEditor route={{ from, to, stops }} errors={errors} onChange={updateDraft} />
        {route && (
          <p className="mt-3 text-sm text-muted">
            About {route.distanceKm} km and {formatDuration(route.durationMin)}
          </p>
        )}
      </Card>

      <Card title="Departure">
        <DateSelector value={draft.date} onChange={(date) => updateDraft({ date })} />
        <div className="mt-4">
          <TextField
            label="Time"
            type="time"
            value={draft.time}
            error={errors.time}
            onChange={(event) => updateDraft({ time: event.target.value })}
          />
        </div>
      </Card>

      <Card title="Vehicle">
        <VehiclePicker
          vehicles={vehicles}
          value={vehicle?.id}
          error={errors.vehicle}
          // Seat counts start again from the new vehicle's capacity.
          onChange={(vehicleId) =>
            updateDraft({ vehicleId, totalSeats: null, offeredSeats: null })
          }
        />
      </Card>

      {vehicle && (
        <Card title="Seats">
          <SeatRow
            label="Total passenger seats"
            hint={`Your vehicle has ${vehicle.capacity}`}
            value={totalSeats}
            max={vehicle.capacity}
            onChange={(value) =>
              updateDraft({ totalSeats: value, offeredSeats: Math.min(offeredSeats, value) })
            }
          />
          <div className="my-4 border-t border-line" />
          <SeatRow
            label="Available seats"
            hint={
              offeredSeats < totalSeats
                ? `${totalSeats - offeredSeats} already taken`
                : 'Lower this if some are taken'
            }
            value={offeredSeats}
            max={totalSeats}
            onChange={(value) => updateDraft({ offeredSeats: value })}
          />
        </Card>
      )}

      <Card title="Fare">
        <TextField
          label="Fare per passenger (₹)"
          type="text"
          inputMode="numeric"
          value={draft.fare}
          error={errors.fare}
          onChange={(event) => updateDraft({ fare: event.target.value.replace(/\D/g, '') })}
        />
        {suggestedFare !== null && draft.fare !== String(suggestedFare) && (
          <Button
            variant="secondary"
            className="mt-3"
            onClick={() => updateDraft({ fare: String(suggestedFare) })}
          >
            Use suggested fare, {formatRupees(suggestedFare)}
          </Button>
        )}
        {fare > 0 && (
          <p className="mt-3 text-sm text-muted">
            Up to{' '}
            <strong className="font-bold text-ink">{formatRupees(fare * offeredSeats)}</strong> if
            every available seat is booked. Passengers pay you directly.
          </p>
        )}
      </Card>

      <Card title="Luggage and instructions">
        <SelectField
          label="Luggage"
          options={LUGGAGE_OPTIONS}
          value={draft.luggage}
          onChange={(event) => updateDraft({ luggage: event.target.value as Luggage })}
        />
        <label htmlFor={instructionsId} className="mt-4 mb-1.5 block text-sm font-semibold">
          Additional instructions (optional)
        </label>
        <textarea
          id={instructionsId}
          rows={3}
          maxLength={MAX_INSTRUCTIONS}
          value={draft.instructions}
          onChange={(event) => updateDraft({ instructions: event.target.value })}
          placeholder="For example, please be ready 10 minutes early"
          className="w-full rounded-xl border border-line bg-canvas px-4 py-3 text-base outline-none placeholder:text-muted focus:border-primary"
        />
        <p className="text-right text-xs text-muted">
          {draft.instructions.length} of {MAX_INSTRUCTIONS}
        </p>
      </Card>

      {postError && (
        <p role="alert" className="rounded-card bg-danger-soft p-4 text-sm font-semibold text-danger">
          {postError.message}
        </p>
      )}
      <Button type="submit" loading={isPending} className="min-h-14 w-full text-base">
        Post Ride
      </Button>
    </form>
  )
}

interface SeatRowProps {
  label: string
  hint: string
  value: number
  max: number
  onChange: (value: number) => void
}

function SeatRow({ label, hint, value, max, onChange }: SeatRowProps) {
  return (
    <div className="flex items-center justify-between gap-3">
      <p>
        <span className="block font-semibold">{label}</span>
        <span className="block text-sm text-muted">{hint}</span>
      </p>
      <Stepper label={label} value={value} max={max} onChange={onChange} />
    </div>
  )
}
