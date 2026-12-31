import { useState } from 'react'
import { SearchX, SlidersHorizontal } from 'lucide-react'
import { useSearchParams } from 'react-router-dom'
import { ListingCard } from '@/components/rental/ListingCard'
import { RentalSearchForm } from '@/components/rental/SearchForm'
import { QueryStates } from '@/components/service/QueryStates'
import { SchemaForm } from '@/components/service/SchemaForm'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { PageHeader } from '@/components/ui/PageHeader'
import { Sheet } from '@/components/ui/Sheet'
import { StateMessage } from '@/components/ui/StateMessage'
import { useServiceQuery } from '@/hooks/useService'
import { PageContainer } from '@/layouts/PageContainer'
import { canBeHired, formatTrip, TRANSMISSIONS } from '@/lib/rental'
import { filterSchema } from '@/lib/rentalSchemas'
import { isComplete, readSearch, toParams } from '@/lib/rentalSearch'
import { renterApi } from '@/services/rental.api'
import type { RentalSearch } from '@/types/rental'

export function RentalSearchPage() {
  const [params, setParams] = useSearchParams()
  const [isEditing, setIsEditing] = useState(false)
  const search = readSearch(params)

  if (!isComplete(search) || isEditing) {
    return (
      <PageContainer>
        <PageHeader title="Find a vehicle" backTo="/rental" />
        <Card>
          <RentalSearchForm
            defaults={{ passengers: 4, ...search }}
            onSearch={(values) => {
              setIsEditing(false)
              setParams(toParams(values))
            }}
          />
        </Card>
      </PageContainer>
    )
  }
  return (
    <PageContainer wide>
      <PageHeader
        title={search.pickup}
        description={`${formatTrip(search.startsAt, search.endsAt)}, ${search.passengers} passengers`}
        backTo="/rental"
        action={
          <Button variant="secondary" onClick={() => setIsEditing(true)}>
            Change
          </Button>
        }
      />
      <Results search={{ page: 1, ...search }} onChange={(next) => setParams(toParams({ ...next }))} />
    </PageContainer>
  )
}

function Results({ search, onChange }: { search: RentalSearch; onChange: (search: RentalSearch) => void }) {
  const [isFiltering, setIsFiltering] = useState(false)
  const query = useServiceQuery(renterApi.search, undefined, search)
  const { data: categories = [] } = useServiceQuery(renterApi.categories)
  const count = [search.category, search.maxPrice, search.transmission, search.hasAc, search.minRating, search.onlyAvailable].filter(Boolean).length
  const dates = toParams({ startsAt: search.startsAt, endsAt: search.endsAt, pickup: search.pickup, destination: search.destination, passengers: search.passengers })

  return (
    <>
      <Button variant="secondary" className="mb-4" onClick={() => setIsFiltering(true)}>
        <SlidersHorizontal className="size-5" aria-hidden />
        Filters{count > 0 && ` (${count})`}
      </Button>
      <QueryStates query={query}>
        {({ items, total, page, limit }) => {
          const shown = items.filter(canBeHired)
          const pages = Math.max(1, Math.ceil(total / limit))
          return shown.length === 0 ? (
            <StateMessage icon={SearchX} title="No vehicles found" body="Try other dates, another place or fewer filters." />
          ) : (
            <>
              <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {shown.map((listing) => (
                  <li key={listing.id}>
                    <ListingCard listing={listing} to={`/rental/vehicles/${listing.id}?${dates}`} />
                  </li>
                ))}
              </ul>
              {pages > 1 && (
                <nav aria-label="Pages" className="mt-5 flex items-center justify-between">
                  <Button variant="secondary" disabled={page <= 1} onClick={() => onChange({ ...search, page: page - 1 })}>
                    Previous
                  </Button>
                  <span className="text-sm text-muted">
                    Page {page} of {pages}
                  </span>
                  <Button variant="secondary" disabled={page >= pages} onClick={() => onChange({ ...search, page: page + 1 })}>
                    Next
                  </Button>
                </nav>
              )}
            </>
          )
        }}
      </QueryStates>
      <Sheet open={isFiltering} onClose={() => setIsFiltering(false)} title="Filters">
        <SchemaForm
          fields={[
            { name: 'category', label: 'Vehicle', type: 'select', options: categories.map(({ key, name }) => ({ value: key, label: name })) },
            { name: 'passengers', label: 'Passengers', type: 'number', isHalf: true },
            { name: 'maxPrice', label: 'Highest price in ₹', type: 'number', isHalf: true },
            { name: 'transmission', label: 'Gearbox', type: 'select', options: TRANSMISSIONS },
            { name: 'minRating', label: 'Operator rating', type: 'select', options: [
              { value: '3', label: '3 or more' },
              { value: '4', label: '4 or more' },
            ] },
            { name: 'hasAc', label: 'Air conditioning', type: 'switch' },
            { name: 'onlyAvailable', label: 'Only available vehicles', type: 'switch' },
          ]}
          schema={filterSchema}
          defaults={{ ...search, minRating: search.minRating && String(search.minRating) }}
          submitLabel="Show vehicles"
          onSubmit={({ minRating, ...filters }) => {
            setIsFiltering(false)
            onChange({ ...search, ...filters, minRating: minRating ? Number(minRating) : undefined, page: 1 })
          }}
        />
      </Sheet>
    </>
  )
}
