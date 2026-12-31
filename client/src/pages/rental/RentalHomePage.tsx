import { CarFront, ChevronRight, KeyRound } from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'
import { ListingCard } from '@/components/rental/ListingCard'
import { RentalSearchForm } from '@/components/rental/SearchForm'
import { Notice } from '@/components/service/Notice'
import { QueryStates } from '@/components/service/QueryStates'
import { ButtonLink } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { PageHeader } from '@/components/ui/PageHeader'
import { Section } from '@/components/ui/Section'
import { StateMessage } from '@/components/ui/StateMessage'
import { useServiceQuery } from '@/hooks/useService'
import { PageContainer } from '@/layouts/PageContainer'
import { toParams } from '@/lib/rentalSearch'
import { renterApi } from '@/services/rental.api'

export function RentalHomePage() {
  const navigate = useNavigate()
  const categories = useServiceQuery(renterApi.categories)
  const vehicles = useServiceQuery(renterApi.search, undefined, { page: 1 })
  return (
    <PageContainer wide>
      <PageHeader
        title="Vehicle rental"
        description="Hire a vehicle with a chauffeur from a licensed operator"
        action={
          <ButtonLink to="/rental/bookings" variant="secondary">
            My rentals
          </ButtonLink>
        }
      />
      <div className="space-y-6">
        <Card>
          <RentalSearchForm onSearch={(values) => void navigate(`/rental/search?${toParams(values)}`)} />
        </Card>
        <Notice>Every rental comes with a chauffeur. Self-drive is not offered.</Notice>
        <Section title="Available vehicles">
          <QueryStates query={vehicles}>
            {({ items, total }) =>
              items.length === 0 ? (
                <StateMessage
                  icon={CarFront}
                  title="No vehicles listed yet"
                  body="Approved vehicles from verified operators will appear here."
                />
              ) : (
                <div className="space-y-4">
                  <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                    {items.slice(0, 6).map((listing) => (
                      <li key={listing.id}>
                        <ListingCard listing={listing} to={`/rental/vehicles/${listing.id}`} />
                      </li>
                    ))}
                  </ul>
                  {total > 6 && (
                    <div className="text-center">
                      <ButtonLink to="/rental/search" variant="secondary">
                        View all {total} vehicles
                      </ButtonLink>
                    </div>
                  )}
                </div>
              )
            }
          </QueryStates>
        </Section>
        <Section title="Kinds of vehicles">
          <QueryStates query={categories}>
            {(items) =>
              items.length === 0 ? (
                <StateMessage icon={KeyRound} title="Nothing here yet" body="SeatGo has not opened any vehicle categories." />
              ) : (
                <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  {items.map(({ key, name, description, seats }) => (
                    <li key={key}>
                      <Link
                        to={`/rental/search?category=${encodeURIComponent(key)}`}
                        className="flex h-full items-center gap-3 rounded-card bg-white p-4 shadow-card transition hover:shadow-raised"
                      >
                        <span className="min-w-0 flex-1">
                          <span className="block font-bold">{name}</span>
                          <span className="block text-sm text-muted">{description}</span>
                          <span className="block text-sm font-semibold text-primary-dark">{seats} seats</span>
                        </span>
                        <ChevronRight className="size-5 text-muted" aria-hidden />
                      </Link>
                    </li>
                  ))}
                </ul>
              )
            }
          </QueryStates>
        </Section>
      </div>
      <p className="mt-8 text-center text-sm text-muted">
        Do you hire out vehicles?{' '}
        <Link to="/rental/operator" className="font-bold text-primary-dark underline">
          Become an operator
        </Link>
      </p>
    </PageContainer>
  )
}
