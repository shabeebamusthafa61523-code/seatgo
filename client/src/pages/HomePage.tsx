import { Bell, CarTaxiFront, ChevronRight, History, Truck } from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'
import { KeralaScene } from '@/components/brand/KeralaScene'
import { Logo } from '@/components/brand/Logo'
import { NearbyTaxiCard } from '@/components/rides/NearbyTaxiCard'
import { RouteCard } from '@/components/rides/RouteCard'
import { SearchForm } from '@/components/search/SearchForm'
import { Section } from '@/components/ui/Section'
import { SkeletonList } from '@/components/ui/Skeleton'
import { ErrorState, StateMessage } from '@/components/ui/StateMessage'
import { UnreadBadge } from '@/components/UnreadBadge'
import { getPlace } from '@/data/places'
import { POPULAR_ROUTES } from '@/data/routes'
import { useNearbyRides } from '@/hooks/useRides'
import { defaultSearchDate, getGreeting } from '@/lib/date'
import { buildSearchPath } from '@/lib/search'
import { useAuthStore } from '@/stores/auth.store'
import { useSearchStore } from '@/stores/search.store'
import type { PlaceId, SearchQuery } from '@/types/ride'

const TEXT_ACTION =
  '-my-2 -mr-2 flex min-h-11 shrink-0 items-center px-2 text-sm font-bold text-primary-dark hover:underline'

export function HomePage() {
  const from = useSearchStore((state) => state.draft.from)

  return (
    <>
      <Hero />
      <div className="mx-auto mt-8 grid max-w-6xl gap-8 px-4 sm:px-6 lg:mt-12 lg:grid-cols-2 lg:gap-x-10">
        <GoodsLink />
        <RecentSearches />
        <NearbyTaxis from={from ?? 'perinthalmanna'} />
        <PopularRoutes />
      </div>
    </>
  )
}

function Hero() {
  const navigate = useNavigate()
  const name = useAuthStore((state) => state.user?.name)
  const { draft, setDraft, addRecent } = useSearchStore()

  function search(query: SearchQuery) {
    addRecent(query)
    void navigate(buildSearchPath(query))
  }

  return (
    <div className="relative">
      <div className="absolute inset-x-0 top-0 isolate h-[336px] overflow-hidden rounded-b-[28px] bg-linear-to-b from-primary-dark to-primary after:absolute after:inset-x-0 after:bottom-0 after:h-10 after:bg-primary-deep lg:h-full lg:rounded-none">
        <KeralaScene className="absolute inset-x-0 bottom-9 z-10 h-[150px] w-full lg:bottom-0 lg:h-[240px]" />
      </div>
      <div className="relative mx-auto max-w-6xl px-4 sm:px-6 lg:grid lg:grid-cols-[1fr_440px] lg:gap-16 lg:pt-14 lg:pb-16">
        <div className="h-[290px] pt-4 text-white lg:h-auto lg:pt-6">
          <div className="flex items-center justify-between md:hidden">
            <Logo onDark />
            <Link
              to="/notifications"
              aria-label="Notifications"
              className="grid size-12 place-items-center rounded-xl bg-white/12"
            >
              <span className="relative">
                <Bell className="size-[22px]" aria-hidden />
                <UnreadBadge />
              </span>
            </Link>
          </div>
          <p className="mt-5 font-medium text-white/90 lg:text-lg">
            {getGreeting()}
            {name && `, ${name.split(' ')[0]}`}
          </p>
          <h1 className="mt-0.5 max-w-md text-[26px] leading-[1.15] font-extrabold tracking-tight text-balance lg:mt-3 lg:text-5xl">
            Every seat has a destination.
          </h1>
          <p className="mt-4 hidden max-w-sm text-lg text-white/90 lg:block">
            Share a taxi between Kerala’s towns and pay only for your seat.
          </p>
        </div>
        <div className="rounded-[20px] bg-white p-4 shadow-raised sm:p-6 md:mx-auto md:w-full md:max-w-xl">
          <h2 className="sr-only">Search for a shared ride</h2>
          <SearchForm value={draft} onChange={setDraft} onSearch={search} />
        </div>
      </div>
    </div>
  )
}

function GoodsLink() {
  return (
    <Link
      to="/goods"
      className="flex min-h-18 items-center gap-4 rounded-card bg-white p-4 shadow-card transition hover:shadow-raised lg:col-span-2"
    >
      <span className="grid size-12 shrink-0 place-items-center rounded-xl bg-accent-soft text-accent-ink">
        <Truck className="size-6" aria-hidden />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block font-bold">Send goods</span>
        <span className="block text-sm text-muted">Book a goods vehicle and driver</span>
      </span>
      <ChevronRight className="size-5 shrink-0 text-muted" aria-hidden />
    </Link>
  )
}

function RecentSearches() {
  const { recent, draft, clearRecent } = useSearchStore()

  return (
    <div className="lg:col-span-2">
      <Section
        title="Recent searches"
        action={
          recent.length > 0 && (
            <button type="button" onClick={clearRecent} className={TEXT_ACTION}>
              Clear
            </button>
          )
        }
      >
        {recent.length === 0 ? (
          <p className="text-sm text-muted">Routes you search will appear here.</p>
        ) : (
          <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
            {recent.map(({ from, to }) => (
              <li key={`${from}-${to}`}>
                <Link
                  to={buildSearchPath({
                    from,
                    to,
                    date: defaultSearchDate(),
                    passengers: draft.passengers,
                  })}
                  className="flex min-h-12 items-center gap-2 rounded-xl border border-line bg-white px-3 text-sm font-semibold transition hover:border-primary"
                >
                  <History className="size-4 shrink-0 text-muted" aria-hidden />
                  <span className="min-w-0 flex-1 truncate">
                    {getPlace(from).name} to {getPlace(to).name}
                  </span>
                  <ChevronRight className="size-4 shrink-0 text-muted" aria-hidden />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Section>
    </div>
  )
}

function NearbyTaxis({ from }: { from: PlaceId }) {
  const { data, isPending, error, refetch } = useNearbyRides(from)

  return (
    <Section title="Nearby taxis" description={`Leaving ${getPlace(from).name} next`}>
      {isPending ? (
        <SkeletonList count={4} itemClassName="h-[104px]" />
      ) : error ? (
        <ErrorState error={error} onRetry={refetch} />
      ) : data.length === 0 ? (
        <StateMessage
          icon={CarTaxiFront}
          title="No taxis nearby"
          body="Choose a different starting point to see more taxis."
        />
      ) : (
        <div className="space-y-3">
          {data.map((ride) => (
            <NearbyTaxiCard key={ride.id} ride={ride} />
          ))}
        </div>
      )}
    </Section>
  )
}

function PopularRoutes() {
  return (
    <Section
      title="Popular routes"
      description="Estimated fare per seat"
      action={
        <Link to="/explore" className={TEXT_ACTION}>
          See all
        </Link>
      }
    >
      <div className="space-y-3">
        {POPULAR_ROUTES.slice(0, 5).map((route) => (
          <RouteCard key={`${route.from}-${route.to}`} route={route} />
        ))}
      </div>
    </Section>
  )
}
