import { useState } from 'react'
import { MapPin, Plus, X } from 'lucide-react'
import { PlacePicker } from '@/components/search/PlacePicker'
import { FieldMessage } from '@/components/ui/FieldMessage'
import { getPlace } from '@/data/places'
import { MAX_STOPS, type RideDraft, type RideErrors } from '@/lib/driverRide'
import type { PlaceId } from '@/types/ride'

type Route = Pick<RideDraft, 'from' | 'to' | 'stops'>
type Target = 'from' | 'to' | 'stop'

const TITLES: Record<Target, string> = {
  from: 'Starting from',
  to: 'Going to',
  stop: 'Add a stop',
}

interface RouteEditorProps {
  route: Route
  errors: RideErrors
  onChange: (route: Route) => void
}

export function RouteEditor({ route, errors, onChange }: RouteEditorProps) {
  const [picking, setPicking] = useState<Target | null>(null)
  const { from, to, stops } = route
  const used = [from, to, ...stops].filter((place) => place !== null)

  function select(id: PlaceId) {
    if (picking === 'stop') onChange({ ...route, stops: [...stops, id] })
    else if (picking) onChange({ ...route, [picking]: id })
  }

  return (
    <>
      <div className="space-y-2">
        <PlaceButton label="Starting location" place={from} error={errors.from} onClick={() => setPicking('from')} />
        {stops.map((stop) => (
          <div
            key={stop}
            className="ml-6 flex min-h-12 items-center gap-3 rounded-xl border border-dashed border-[#a9b8b0] pl-4"
          >
            <span className="min-w-0 flex-1">
              <span className="text-sm text-muted">Stop: </span>
              <span className="font-semibold">{getPlace(stop).name}</span>
            </span>
            <button
              type="button"
              aria-label={`Remove stop ${getPlace(stop).name}`}
              onClick={() => onChange({ ...route, stops: stops.filter((item) => item !== stop) })}
              className="grid size-12 shrink-0 place-items-center text-muted hover:text-danger"
            >
              <X className="size-5" />
            </button>
          </div>
        ))}
        {stops.length < MAX_STOPS && (
          <button
            type="button"
            onClick={() => setPicking('stop')}
            className="ml-6 flex min-h-11 items-center gap-2 px-1 text-sm font-bold text-primary-dark hover:underline"
          >
            <Plus className="size-4" aria-hidden />
            Add a stop on the way
          </button>
        )}
        <PlaceButton label="Destination" place={to} error={errors.to} onClick={() => setPicking('to')} />
      </div>

      <PlacePicker
        open={picking !== null}
        title={picking ? TITLES[picking] : ''}
        exclude={used}
        showSaved={false}
        onClose={() => setPicking(null)}
        onSelect={select}
      />
    </>
  )
}

interface PlaceButtonProps {
  label: string
  place: PlaceId | null
  error?: string
  onClick: () => void
}

function PlaceButton({ label, place, error, onClick }: PlaceButtonProps) {
  return (
    <div>
      <button
        type="button"
        onClick={onClick}
        className={`flex min-h-16 w-full items-center gap-3 rounded-xl border px-4 text-left transition hover:border-primary ${error ? 'border-danger' : 'border-line'}`}
      >
        <MapPin
          className={`size-5 shrink-0 ${label === 'Destination' ? 'fill-accent text-accent-ink' : 'text-primary'}`}
          aria-hidden
        />
        <span className="min-w-0">
          <span className="block text-xs font-semibold text-muted">{label}</span>
          <span className={place ? 'text-[17px] font-bold' : 'text-muted'}>
            {place ? getPlace(place).name : 'Choose a town'}
          </span>
        </span>
      </button>
      <FieldMessage error={error} />
    </div>
  )
}
