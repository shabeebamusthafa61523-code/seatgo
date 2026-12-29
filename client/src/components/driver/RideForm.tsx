import { useId, useRef, useState, type FormEvent } from 'react'
import { flushSync } from 'react-dom'
import { RouteEditor } from '@/components/driver/RouteEditor'
import { VehiclePicker } from '@/components/driver/VehiclePicker'
import { DateSelector } from '@/components/search/DateSelector'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { SelectField } from '@/components/ui/SelectField'
import { Stepper } from '@/components/ui/Stepper'
import { TextField } from '@/components/ui/TextField'
import { getRouteSummary } from '@/data/routes'
import { formatDuration } from '@/lib/date'
import {
  LUGGAGE_LABELS,
  MAX_INSTRUCTIONS,
  getDriverRoute,
  resolveSeats,
  validateRide,
  type RideDraft,
} from '@/lib/driverRide'
import { formatRupees } from '@/lib/format'
import type { DriverRide, DriverVehicle, Luggage, PostRideInput } from '@/types/driver'

const LUGGAGE_OPTIONS = Object.entries(LUGGAGE_LABELS).map(([value, label]) => ({ value, label }))

interface RideFormProps {
  vehicles: DriverVehicle[]
  draft: RideDraft
  onChange: (changes: Partial<RideDraft>) => void
  onSubmit: (ride: PostRideInput) => void
  submitLabel: string
  isPending: boolean
  error: Error | null
  /** The ride being edited. */
  original?: DriverRide
}

/** For posting a ride and for editing one. */
export function RideForm({
  vehicles,
  draft,
  onChange,
  onSubmit,
  submitLabel,
  isPending,
  error,
  original,
}: RideFormProps) {
  const formRef = useRef<HTMLFormElement>(null)
  const instructionsId = useId()
  const [showErrors, setShowErrors] = useState(false)
  // Passengers have agreed to the rest.
  const isLocked =
    original !== undefined && (original.bookedSeats > 0 || original.pendingRequests > 0)

  const { from, to, stops } = draft
  const { vehicle, totalSeats, offeredSeats } = resolveSeats(draft, vehicles)
  const validation = validateRide(draft, vehicles, original)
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
    onSubmit(validation.ride)
  }

  return (
    <form ref={formRef} onSubmit={submit} noValidate className="space-y-4">
      {isLocked ? (
        <p className="rounded-card bg-accent-soft p-4 text-sm font-semibold text-accent-ink">
          Passengers have asked for seats on this ride, so only the seats and instructions can
          change.
        </p>
      ) : (
        <>
          <Card title="Route">
            <RouteEditor route={{ from, to, stops }} errors={errors} onChange={onChange} />
            {route && (
              <p className="mt-3 text-sm text-muted">
                About {route.distanceKm} km and {formatDuration(route.durationMin)}
              </p>
            )}
          </Card>

          <Card title="Departure">
            <DateSelector value={draft.date} onChange={(date) => onChange({ date })} />
            <div className="mt-4">
              <TextField
                label="Time"
                type="time"
                value={draft.time}
                error={errors.time}
                onChange={(event) => onChange({ time: event.target.value })}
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
                onChange({ vehicleId, totalSeats: null, offeredSeats: null })
              }
            />
          </Card>
        </>
      )}

      {vehicle && (
        <Card title="Seats">
          <SeatRow
            label="Total passenger seats"
            hint={`Your vehicle has ${vehicle.capacity}`}
            value={totalSeats}
            max={vehicle.capacity}
            onChange={(value) =>
              onChange({ totalSeats: value, offeredSeats: Math.min(offeredSeats, value) })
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
            onChange={(value) => onChange({ offeredSeats: value })}
          />
        </Card>
      )}

      {!isLocked && (
        <Card title="Fare">
          <TextField
            label="Fare per passenger (₹)"
            type="text"
            inputMode="numeric"
            value={draft.fare}
            error={errors.fare}
            onChange={(event) => onChange({ fare: event.target.value.replace(/\D/g, '') })}
          />
          {suggestedFare !== null && draft.fare !== String(suggestedFare) && (
            <Button
              variant="secondary"
              className="mt-3"
              onClick={() => onChange({ fare: String(suggestedFare) })}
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

      )}

      <Card title={isLocked ? 'Instructions' : 'Luggage and instructions'}>
        {!isLocked && (
          <div className="mb-4">
            <SelectField
              label="Luggage"
              options={LUGGAGE_OPTIONS}
              value={draft.luggage}
              onChange={(event) => onChange({ luggage: event.target.value as Luggage })}
            />
          </div>
        )}
        <label htmlFor={instructionsId} className="mb-1.5 block text-sm font-semibold">
          Additional instructions (optional)
        </label>
        <textarea
          id={instructionsId}
          rows={3}
          maxLength={MAX_INSTRUCTIONS}
          value={draft.instructions}
          onChange={(event) => onChange({ instructions: event.target.value })}
          placeholder="For example, please be ready 10 minutes early"
          className="w-full rounded-xl border border-line bg-canvas px-4 py-3 text-base outline-none placeholder:text-muted focus:border-primary"
        />
        <p className="text-right text-xs text-muted">
          {draft.instructions.length} of {MAX_INSTRUCTIONS}
        </p>
      </Card>

      {error && (
        <p role="alert" className="rounded-card bg-danger-soft p-4 text-sm font-semibold text-danger">
          {error.message}
        </p>
      )}
      <Button type="submit" loading={isPending} className="min-h-14 w-full text-base">
        {submitLabel}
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
