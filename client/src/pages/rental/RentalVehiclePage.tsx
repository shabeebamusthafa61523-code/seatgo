import { BadgeCheck } from 'lucide-react'
import { useParams, useSearchParams } from 'react-router-dom'
import { Gallery } from '@/components/service/Gallery'
import { Notice } from '@/components/service/Notice'
import { PersonCard } from '@/components/service/PersonCard'
import { PriceBreakdown } from '@/components/service/PriceBreakdown'
import { QueryStates } from '@/components/service/QueryStates'
import { ReviewList } from '@/components/service/ReviewList'
import { ButtonLink } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { DetailList } from '@/components/ui/DetailList'
import { PageHeader } from '@/components/ui/PageHeader'
import { useServiceQuery } from '@/hooks/useService'
import { PageContainer } from '@/layouts/PageContainer'
import { formatRupees } from '@/lib/format'
import { canBeHired, formatTrip, FUELS } from '@/lib/rental'
import { readSearch, toParams } from '@/lib/rentalSearch'
import { renterApi } from '@/services/rental.api'

export function RentalVehiclePage() {
  const { vehicleId = '' } = useParams()
  const [params] = useSearchParams()
  const search = readSearch(params)
  const { startsAt, endsAt } = search
  const query = useServiceQuery(renterApi.vehicle, { id: vehicleId }, { startsAt, endsAt })
  return (
    <PageContainer wide>
      <QueryStates query={query}>
        {(vehicle) => {
          const { name, category, operator, terms, chauffeur, deposit, price, isAvailable } = vehicle
          return (
            <>
              <PageHeader title={name} description={category.name} backTo="/rental" />
              <div className="grid items-start gap-5 lg:grid-cols-[1fr_380px]">
                <div className="space-y-4">
                  <Gallery photos={vehicle.photos} label={name} />
                  {vehicle.description && <p className="wrap-break-word whitespace-pre-line">{vehicle.description}</p>}
                  <Card title="Vehicle">
                    <DetailList
                      items={[
                        ['Seats', String(vehicle.seats)],
                        ['Bags', String(vehicle.luggage)],
                        ['Air conditioning', vehicle.hasAc ? 'Yes' : 'No'],
                        ['Year', String(vehicle.year)],
                        ['Fuel', FUELS.find(({ value }) => value === vehicle.fuel)?.label ?? vehicle.fuel],
                      ]}
                    />
                  </Card>
                  <Card title="Operator">
                    <PersonCard
                      person={operator}
                      details={
                        <p className="flex items-center gap-1">
                          {operator.isVerified && <BadgeCheck className="size-4 text-primary" aria-hidden />}
                          {operator.isVerified ? 'Verified by SeatGo, ' : ''}
                          {operator.bookings} rentals since {new Date(operator.since).getFullYear()}
                        </p>
                      }
                    />
                    {operator.about && <p className="mt-3 wrap-break-word">{operator.about}</p>}
                    <h3 className="mt-4 font-bold">Chauffeur</h3>
                    <p>{chauffeur ?? 'A chauffeur of the operator drives you.'}</p>
                  </Card>
                  <Card title="What is included">
                    <DetailList
                      items={[
                        ['Distance', `${terms.includedKm} km`],
                        ['Time', `${terms.includedHours} hours`],
                        ['Each further km', formatRupees(terms.extraKm)],
                        ['Each further hour', formatRupees(terms.extraHour)],
                        ['Fuel', terms.fuelPolicy],
                        ['Tolls and parking', terms.tollPolicy],
                      ]}
                    />
                  </Card>
                  <Card title="Rules and cancellation">
                    <ul className="list-disc space-y-1 pl-5 text-[15px]">
                      {[...terms.cancellation, ...terms.rules].map((rule) => (
                        <li key={rule}>{rule}</li>
                      ))}
                    </ul>
                  </Card>
                  <Card title="Ratings">
                    <ReviewList reviews={vehicle.reviews} />
                  </Card>
                </div>
                <div className="space-y-4 lg:sticky lg:top-24">
                  <Card title="Price">
                    {startsAt && endsAt && <p className="mb-3 text-sm text-muted">{formatTrip(startsAt, endsAt)}</p>}
                    {price ? <PriceBreakdown price={price} /> : <p>Choose your dates to see the price.</p>}
                    <p className="mt-3 text-sm text-muted">
                      {deposit > 0
                        ? `Deposit: ${formatRupees(deposit)}. You get it back after the trip if nothing is damaged.`
                        : 'No deposit.'}
                    </p>
                  </Card>
                  {!canBeHired(vehicle) ? (
                    <Notice tone="warning">This vehicle has no chauffeur, so it cannot be booked.</Notice>
                  ) : !isAvailable && startsAt ? (
                    <Notice tone="warning">Not available on these dates. Choose other dates in the next step.</Notice>
                  ) : null}
                  {canBeHired(vehicle) && (
                    <ButtonLink to={`/rental/vehicles/${vehicleId}/book?${toParams({ ...search })}`} className="w-full">
                      Book with chauffeur
                    </ButtonLink>
                  )}
                </div>
              </div>
            </>
          )
        }}
      </QueryStates>
    </PageContainer>
  )
}
