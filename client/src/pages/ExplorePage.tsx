import { useState } from 'react'
import { ChevronDown, MapPin } from 'lucide-react'
import { RouteCard } from '@/components/rides/RouteCard'
import { PlacePicker } from '@/components/search/PlacePicker'
import { PageHeader } from '@/components/ui/PageHeader'
import { Section } from '@/components/ui/Section'
import { SkeletonList } from '@/components/ui/Skeleton'
import { ErrorState } from '@/components/ui/StateMessage'
import { getPlace } from '@/data/places'
import { useDestinations, usePopularRoutes } from '@/hooks/useRides'
import { PageContainer } from '@/layouts/PageContainer'
import type { PlaceId, RouteSummary } from '@/types/ride'

export function ExplorePage() {
  const [from, setFrom] = useState<PlaceId>('perinthalmanna')
  const [isPicking, setIsPicking] = useState(false)
  const destinations = useDestinations(from)
  const popular = usePopularRoutes()

  return (
    <PageContainer wide>
      <PageHeader title="Explore" description="See where a shared taxi can take you" />
      <button
        type="button"
        onClick={() => setIsPicking(true)}
        className="mb-8 flex min-h-16 w-full max-w-md items-center gap-3 rounded-card bg-white px-4 text-left shadow-card transition hover:shadow-raised"
      >
        <MapPin className="size-5 text-primary" aria-hidden />
        <span className="flex-1">
          <span className="block text-xs font-semibold text-muted">Leaving from</span>
          <span className="block text-[17px] font-bold">{getPlace(from).name}</span>
        </span>
        <ChevronDown className="size-5 text-muted" aria-hidden />
      </button>

      <div className="space-y-8">
        <Section title={`From ${getPlace(from).name}`} description="Nearest first">
          <RouteList query={destinations} count={5} />
        </Section>
        <Section title="Popular across Kerala">
          <RouteList query={popular} count={6} />
        </Section>
      </div>

      <PlacePicker
        open={isPicking}
        title="Leaving from"
        onClose={() => setIsPicking(false)}
        onSelect={setFrom}
      />
    </PageContainer>
  )
}

interface RouteListProps {
  query: { data?: RouteSummary[]; error: Error | null; refetch: () => unknown }
  count: number
}

const GRID = 'grid gap-3 md:grid-cols-2 lg:grid-cols-3'

function RouteList({ query: { data, error, refetch }, count }: RouteListProps) {
  if (error) return <ErrorState error={error} onRetry={refetch} />
  if (!data) return <SkeletonList count={count} itemClassName="h-20" className={GRID} />
  return (
    <div className={GRID}>
      {data.map((route) => (
        <RouteCard key={`${route.from}-${route.to}`} route={route} />
      ))}
    </div>
  )
}
