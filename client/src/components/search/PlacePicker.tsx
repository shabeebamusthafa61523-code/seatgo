import { useState } from 'react'
import { Bookmark, MapPin, Search } from 'lucide-react'
import { Sheet } from '@/components/ui/Sheet'
import { PLACES, getPlace } from '@/data/places'
import { useProfileStore } from '@/stores/profile.store'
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
  const savedLocations = useProfileStore((state) => state.savedLocations)
  const needle = term.trim().toLowerCase()
  const matches = PLACES.filter(
    ({ id, name, nameMl, stops }) =>
      !exclude.includes(id) &&
      [name, nameMl, ...stops].some((text) => text.toLowerCase().includes(needle)),
  )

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

      <ul className="mt-3 pb-4">
        {matches.map(({ id, name, nameMl, district }) => (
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
                <span className="block text-sm text-muted">{district}</span>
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
