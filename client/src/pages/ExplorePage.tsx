import { useState } from 'react'
import { ChevronDown, MapPin } from 'lucide-react'
import { RouteCard } from '@/components/rides/RouteCard'
import { PlacePicker } from '@/components/search/PlacePicker'
import { PageHeader } from '@/components/ui/PageHeader'
import { Section } from '@/components/ui/Section'
import { getPlace } from '@/data/places'
import { getRoutesFrom, POPULAR_ROUTES } from '@/data/routes'
import { PageContainer } from '@/layouts/PageContainer'
import type { PlaceId, RouteSummary } from '@/types/ride'

export function ExplorePage() {
  const [from, setFrom] = useState<PlaceId>('perinthalmanna')
  const [isPicking, setIsPicking] = useState(false)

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
          <RouteList routes={getRoutesFrom(from)} />
        </Section>
        <Section title="Popular across Kerala">
          <RouteList routes={POPULAR_ROUTES} />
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

function RouteList({ routes }: { routes: RouteSummary[] }) {
  return (
    <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
      {routes.map((route) => (
        <RouteCard key={`${route.from}-${route.to}`} route={route} />
      ))}
    </div>
  )
}
