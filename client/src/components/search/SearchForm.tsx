import { useState, type FormEvent } from 'react'
import { ArrowUpDown, MapPin, Search, UsersRound } from 'lucide-react'
import { DateSelector } from '@/components/search/DateSelector'
import { PlacePicker } from '@/components/search/PlacePicker'
import { Button } from '@/components/ui/Button'
import { Stepper } from '@/components/ui/Stepper'
import { getPlace } from '@/data/places'
import { MAX_PASSENGERS } from '@/lib/search'
import type { PlaceId, SearchDraft, SearchQuery } from '@/types/ride'

type Field = 'from' | 'to'

interface SearchFormProps {
  value: SearchDraft
  onChange: (value: SearchDraft) => void
  onSearch: (query: SearchQuery) => void
}

export function SearchForm({ value, onChange, onSearch }: SearchFormProps) {
  const [picking, setPicking] = useState<Field | null>(null)
  const [showErrors, setShowErrors] = useState(false)
  const { from, to, date, passengers } = value

  function selectPlace(id: PlaceId) {
    if (!picking) return
    const other: Field = picking === 'from' ? 'to' : 'from'
    const next = { ...value, [picking]: id }
    // Choosing the place at the other end swaps the two.
    if (value[other] === id) next[other] = value[picking]
    onChange(next)
  }

  function submit(event: FormEvent) {
    event.preventDefault()
    if (from && to) onSearch({ from, to, date, passengers })
    else setShowErrors(true)
  }

  return (
    <>
      <form onSubmit={submit} className="space-y-4">
        <div className="relative rounded-xl border border-line">
          <PlaceField
            label="From"
            placeholder="Choose a starting point"
            place={from}
            error={showErrors && !from}
            onClick={() => setPicking('from')}
          />
          <div className="mr-16 ml-[52px] border-t border-line" />
          <PlaceField
            label="To"
            placeholder="Where are you going?"
            place={to}
            error={showErrors && !to}
            onClick={() => setPicking('to')}
          />
          <span
            aria-hidden
            className="absolute top-[43px] bottom-[43px] left-[25px] border-l-2 border-dotted border-[#a9b8b0]"
          />
          <button
            type="button"
            aria-label="Swap origin and destination"
            onClick={() => onChange({ ...value, from: to, to: from })}
            className="absolute top-1/2 right-3 grid size-12 -translate-y-1/2 place-items-center rounded-full border border-line bg-white text-primary shadow-card transition hover:bg-mint active:rotate-180"
          >
            <ArrowUpDown className="size-5" />
          </button>
        </div>

        <DateSelector value={date} onChange={(next) => onChange({ ...value, date: next })} />

        <div className="flex items-center justify-between">
          <span className="flex items-center gap-3 pl-1 font-semibold">
            <UsersRound className="size-5 text-primary" aria-hidden />
            Passengers
          </span>
          <Stepper
            label="Passengers"
            value={passengers}
            max={MAX_PASSENGERS}
            onChange={(next) => onChange({ ...value, passengers: next })}
          />
        </div>

        <Button type="submit" className="min-h-14 w-full text-base">
          <Search className="size-5" aria-hidden />
          Find Shared Rides
        </Button>
      </form>

      <PlacePicker
        open={picking !== null}
        title={picking === 'from' ? 'Leaving from' : 'Going to'}
        onClose={() => setPicking(null)}
        onSelect={selectPlace}
      />
    </>
  )
}

interface PlaceFieldProps {
  label: string
  placeholder: string
  place: PlaceId | null
  error: boolean
  onClick: () => void
}

function PlaceField({ label, placeholder, place, error, onClick }: PlaceFieldProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex min-h-[68px] w-full items-center gap-3 rounded-xl py-2 pr-16 pl-4 text-left"
    >
      <span className="grid w-5 shrink-0 place-items-center">
        {label === 'From' ? (
          <span className="size-3.5 rounded-full border-[3.5px] border-primary" />
        ) : (
          <MapPin className="size-5 fill-accent text-accent-ink" aria-hidden />
        )}
      </span>
      <span className="min-w-0">
        <span className="block text-xs font-semibold text-muted">{label}</span>
        <span className={`block truncate ${place ? 'text-[17px] font-bold' : 'text-muted'}`}>
          {place ? getPlace(place).name : placeholder}
        </span>
        {error && (
          <span role="alert" className="block text-xs font-semibold text-danger">
            Choose a place to continue
          </span>
        )}
      </span>
    </button>
  )
}
