import { useMemo, useState } from 'react'
import { Bookmark, LocateFixed, MapPin, Search } from 'lucide-react'
import { Sheet } from '@/components/ui/Sheet'
import { PLACES, getPlace } from '@/data/places'
import { usePassengerProfile } from '@/hooks/useProfile'
import { formatDistanceKm, haversineKm } from '@/lib/geo'
import type { PlaceId } from '@/types/ride'

interface PlacePickerProps {
  open: boolean
  title: string
  /** Places to leave out, such as ones already on the route. */
  exclude?: PlaceId[]
  /** Shows the passenger's saved locations as shortcuts. */
  showSaved?: boolean
  onClose: () => void
  onSelect: (id: PlaceId) => void
}

export function PlacePicker({
  open,
  title,
  exclude = [],
  showSaved = true,
  onClose,
  onSelect,
}: PlacePickerProps) {
  return (
    <Sheet open={open} title={title} onClose={onClose}>
      <PlaceList
        exclude={exclude}
        showSaved={showSaved}
        onSelect={(id) => {
          onSelect(id)
          onClose()
        }}
      />
    </Sheet>
  )
}

type PlaceListProps = Required<Pick<PlacePickerProps, 'exclude' | 'showSaved' | 'onSelect'>>

function PlaceList({ exclude, showSaved, onSelect }: PlaceListProps) {
  const [term, setTerm] = useState('')
  const [coords, setCoords] = useState<[number, number] | null>(null)
  const [isLocating, setIsLocating] = useState(false)
  const [gpsError, setGpsError] = useState<string>()
  const savedLocations = usePassengerProfile().data?.savedLocations ?? []
  const needle = term.trim().toLowerCase()

  function requestGpsLocation() {
    if (!('geolocation' in navigator)) {
      setGpsError('GPS is not supported on this device or browser.')
      return
    }
    setIsLocating(true)
    setGpsError(undefined)
    navigator.geolocation.getCurrentPosition(
      ({ coords: pos }) => {
        setCoords([pos.longitude, pos.latitude])
        setIsLocating(false)
      },
      (error) => {
        setIsLocating(false)
        if (error.code === error.PERMISSION_DENIED) {
          setGpsError('Location access is blocked. Please turn on GPS and allow location permission to see nearby towns.')
        } else if (error.code === error.POSITION_UNAVAILABLE) {
          setGpsError('Location is unavailable. Please turn on your device GPS and try again.')
        } else {
          setGpsError('Could not get your location in time. Please check that GPS is turned on and try again.')
        }
      },
      { enableHighAccuracy: true, timeout: 10_000, maximumAge: 60_000 },
    )
  }

  const matches = useMemo(() => {
    const filtered = PLACES.filter(
      ({ id, name, nameMl, district, stops }) =>
        !exclude.includes(id) &&
        [name, nameMl, district, ...stops].some((text) => text.toLowerCase().includes(needle)),
    ).map((place) => ({
      place,
      distanceKm: coords ? haversineKm(coords, place.coordinates) : undefined,
    }))

    if (coords) {
      filtered.sort((a, b) => (a.distanceKm ?? 0) - (b.distanceKm ?? 0))
    }
    return filtered
  }, [coords, exclude, needle])

  return (
    // The fixed height stops the sheet from jumping while typing.
    <div className="h-[60dvh] sm:h-[460px]">
      <label className="flex items-center gap-3 rounded-xl border border-line bg-canvas px-4 focus-within:border-primary">
        <Search className="size-5 text-muted" aria-hidden />
        <input
          type="search"
          value={term}
          onChange={(event) => setTerm(event.target.value)}
          placeholder="Search a town or stop"
          aria-label="Search a town or stop"
          className="min-h-12 w-full min-w-0 bg-transparent text-base outline-none placeholder:text-muted"
        />
      </label>

      <div className="mt-3">
        <button
          type="button"
          disabled={isLocating}
          onClick={requestGpsLocation}
          className="flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-primary/25 bg-mint px-4 text-sm font-semibold text-primary-dark transition hover:bg-mint/80 disabled:opacity-60"
        >
          <LocateFixed className="size-4 shrink-0" aria-hidden />
          {isLocating
            ? 'Finding your location…'
            : coords
              ? 'Showing nearby towns (tap to refresh GPS)'
              : 'Turn on GPS to find nearby towns'}
        </button>
        {gpsError && (
          <p role="alert" className="mt-2 rounded-xl bg-accent-soft px-3 py-2 text-xs font-semibold text-accent-ink">
            {gpsError}
          </p>
        )}
      </div>

      {showSaved && !needle && savedLocations.length > 0 && (
        <div className="mt-4 flex flex-wrap gap-2">
          {savedLocations.map(({ id, label, placeId }) => (
            <button
              key={id}
              type="button"
              onClick={() => onSelect(placeId)}
              className="flex min-h-11 items-center gap-2 rounded-xl bg-mint px-3.5 text-sm font-semibold text-primary-dark"
            >
              <Bookmark className="size-4" aria-hidden />
              {label}: {getPlace(placeId).name}
            </button>
          ))}
        </div>
      )}

      {coords && !needle && matches.length > 0 && (
        <p className="mt-4 px-2 text-xs font-bold uppercase tracking-wide text-muted">
          Nearby towns
        </p>
      )}

      <ul className="mt-2 pb-4">
        {matches.map(({ place: { id, name, nameMl, district }, distanceKm }) => (
          <li key={id}>
            <button
              type="button"
              onClick={() => onSelect(id)}
              className="flex min-h-16 w-full items-center gap-3 rounded-xl px-2 text-left transition hover:bg-mint"
            >
              <span className="grid size-10 shrink-0 place-items-center rounded-full bg-mint text-primary">
                <MapPin className="size-5" aria-hidden />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block font-semibold">{name}</span>
                <span className="block text-sm text-muted">
                  {distanceKm !== undefined ? `${formatDistanceKm(distanceKm)} · ${district}` : district}
                </span>
              </span>
              <span lang="ml" className="text-sm text-muted">
                {nameMl}
              </span>
            </button>
          </li>
        ))}
      </ul>
      {matches.length === 0 && (
        <p className="py-6 text-center text-sm text-muted">
          No places match “{term.trim()}”. SeatGo currently covers {PLACES.length} towns.
        </p>
      )}
    </div>
  )
}
