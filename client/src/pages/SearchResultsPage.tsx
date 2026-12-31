import { useState } from 'react'
import { CarTaxiFront, MapPinned, SlidersHorizontal } from 'lucide-react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { RideCard } from '@/components/rides/RideCard'
import { SearchForm } from '@/components/search/SearchForm'
import { Button, ButtonLink } from '@/components/ui/Button'
import { PageHeader } from '@/components/ui/PageHeader'
import { SegmentedControl } from '@/components/ui/SegmentedControl'
import { SelectField } from '@/components/ui/SelectField'
import { Sheet } from '@/components/ui/Sheet'
import { SkeletonList } from '@/components/ui/Skeleton'
import { ErrorState, StateMessage } from '@/components/ui/StateMessage'
import { getPlace } from '@/data/places'
import { RIDES_PATH } from '@/data/services'
import { useRideSearch } from '@/hooks/useRides'
import { PageContainer } from '@/layouts/PageContainer'
import { addDays, formatDay } from '@/lib/date'
import { VEHICLE_SEATS } from '@/lib/driverRide'
import { formatRupees, pluralize } from '@/lib/format'
import { buildSearchPath, parseSearch } from '@/lib/search'
import { useSearchStore } from '@/stores/search.store'
import type { VehicleType } from '@/types/driver'
import type { Ride, RideFilters, SearchDraft, SearchQuery } from '@/types/ride'

type Sort = 'earliest' | 'cheapest' | 'rating'

const SORT_OPTIONS: { value: Sort; label: string }[] = [
  { value: 'earliest', label: 'Earliest' },
  { value: 'cheapest', label: 'Lowest fare' },
  { value: 'rating', label: 'Top rated' },
]

const FARE_OPTIONS = [
  { value: '', label: 'Any fare' },
  ...[100, 200, 300, 500].map((fare) => ({
    value: String(fare),
    label: `Up to ${formatRupees(fare)}`,
  })),
]

const VEHICLE_OPTIONS = [
  { value: '', label: 'Any vehicle' },
  ...Object.keys(VEHICLE_SEATS).map((type) => ({ value: type, label: type })),
]

const COMPARE: Record<Sort, (a: Ride, b: Ride) => number> = {
  earliest: (a, b) => a.departure - b.departure,
  cheapest: (a, b) => a.farePerSeat - b.farePerSeat || a.departure - b.departure,
  rating: (a, b) => b.driver.rating - a.driver.rating || a.departure - b.departure,
}

export function SearchResultsPage() {
  const [params] = useSearchParams()
  const query = parseSearch(params)

  return (
    <PageContainer wide>
      {query ? (
        <Results query={query} />
      ) : (
        <>
          <PageHeader title="Shared rides" backTo={RIDES_PATH} />
          <StateMessage
            icon={MapPinned}
            title="Choose your route"
            body="Pick where you are leaving from and where you are going."
          >
            <ButtonLink to={RIDES_PATH}>Search rides</ButtonLink>
          </StateMessage>
        </>
      )}
    </PageContainer>
  )
}

function Results({ query }: { query: SearchQuery }) {
  const navigate = useNavigate()
  const addRecent = useSearchStore((state) => state.addRecent)
  const [sort, setSort] = useState<Sort>('earliest')
  // Null while the edit sheet is closed.
  const [draft, setDraft] = useState<SearchDraft | null>(null)
  const [filters, setFilters] = useState<RideFilters>({})
  const hasFilters = filters.maxFare !== undefined || filters.vehicleType !== undefined
  const { data, isPending, error, refetch } = useRideSearch(query, filters)

  function search(next: SearchQuery) {
    setDraft(null)
    addRecent(next)
    void navigate(buildSearchPath(next), { replace: true })
  }

  return (
    <>
      <PageHeader
        title={`${getPlace(query.from).name} to ${getPlace(query.to).name}`}
        description={`${formatDay(query.date)}, ${pluralize(query.passengers, 'passenger')}`}
        backTo={RIDES_PATH}
        action={
          <button
            type="button"
            aria-label="Edit search"
            onClick={() => setDraft(query)}
            className="grid size-12 shrink-0 place-items-center rounded-xl bg-white text-primary shadow-card transition hover:bg-mint"
          >
            <SlidersHorizontal className="size-5" />
          </button>
        }
      />

      <div className="mb-4 max-w-md space-y-3">
        <SegmentedControl label="Sort rides" options={SORT_OPTIONS} value={sort} onChange={setSort} />
        <div className="grid grid-cols-2 gap-3">
          <SelectField
            label="Fare per seat"
            options={FARE_OPTIONS}
            value={filters.maxFare ?? ''}
            onChange={({ target }) =>
              setFilters({ ...filters, maxFare: target.value ? Number(target.value) : undefined })
            }
          />
          <SelectField
            label="Vehicle"
            options={VEHICLE_OPTIONS}
            value={filters.vehicleType ?? ''}
            onChange={({ target }) =>
              setFilters({ ...filters, vehicleType: (target.value || undefined) as VehicleType })
            }
          />
        </div>
      </div>

      {isPending ? (
        <SkeletonList
          count={4}
          itemClassName="h-[270px]"
          className="grid gap-4 md:grid-cols-2"
        />
      ) : error ? (
        <ErrorState error={error} onRetry={refetch} />
      ) : data.length === 0 && hasFilters ? (
        <StateMessage
          icon={CarTaxiFront}
          title="No taxis match your filters"
          body="Try a higher fare or another vehicle."
        >
          <Button onClick={() => setFilters({})}>Clear filters</Button>
        </StateMessage>
      ) : data.length === 0 ? (
        <StateMessage
          icon={CarTaxiFront}
          title="No taxis with enough seats"
          body={`Nothing left for ${pluralize(query.passengers, 'passenger')} on this day. The next day may have more.`}
        >
          <Button onClick={() => search({ ...query, date: addDays(query.date, 1) })}>
            Try {formatDay(addDays(query.date, 1))}
          </Button>
          <Button variant="secondary" onClick={() => setDraft(query)}>
            Edit search
          </Button>
        </StateMessage>
      ) : (
        <>
          <p className="mb-3 text-sm font-semibold text-muted">
            {pluralize(data.length, 'taxi')} available
          </p>
          <div className="grid gap-4 md:grid-cols-2">
            {data.toSorted(COMPARE[sort]).map((ride) => (
              <RideCard key={ride.id} ride={ride} passengers={query.passengers} />
            ))}
          </div>
        </>
      )}

      <Sheet open={draft !== null} onClose={() => setDraft(null)} title="Edit search">
        {draft && <SearchForm value={draft} onChange={setDraft} onSearch={search} />}
      </Sheet>
    </>
  )
}
