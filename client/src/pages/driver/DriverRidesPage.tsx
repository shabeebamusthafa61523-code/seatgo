import { CalendarClock, CircleX, Flag, Navigation, Plus, type LucideIcon } from 'lucide-react'
import { useSearchParams } from 'react-router-dom'
import { DriverRideCard } from '@/components/driver/DriverRideCard'
import { ButtonLink } from '@/components/ui/Button'
import { PageHeader } from '@/components/ui/PageHeader'
import { SegmentedControl } from '@/components/ui/SegmentedControl'
import { SkeletonList } from '@/components/ui/Skeleton'
import { ErrorState, StateMessage } from '@/components/ui/StateMessage'
import { useDriverRides } from '@/hooks/useDriver'
import { PageContainer } from '@/layouts/PageContainer'
import { departsAt } from '@/lib/driverRide'
import type { DriverRideStatus } from '@/types/driver'

const TABS: { value: DriverRideStatus; label: string }[] = [
  { value: 'scheduled', label: 'Upcoming' },
  { value: 'active', label: 'Active' },
  { value: 'completed', label: 'Completed' },
  { value: 'cancelled', label: 'Cancelled' },
]

const EMPTY: Record<DriverRideStatus, { icon: LucideIcon; title: string; body: string }> = {
  scheduled: {
    icon: CalendarClock,
    title: 'No upcoming rides',
    body: 'Post a ride and passengers can start asking for seats.',
  },
  active: {
    icon: Navigation,
    title: 'You are not driving now',
    body: 'Start an upcoming ride when you are ready to leave.',
  },
  completed: { icon: Flag, title: 'No completed rides', body: 'Finished rides will appear here.' },
  cancelled: {
    icon: CircleX,
    title: 'No cancelled rides',
    body: 'Rides you cancel will appear here.',
  },
}

export function DriverRidesPage() {
  const [params, setParams] = useSearchParams()
  const tab = TABS.find(({ value }) => value === params.get('tab'))?.value ?? 'scheduled'
  const { data, isPending, error, refetch } = useDriverRides()

  const rides = data
    ?.filter(({ status }) => status === tab)
    // Soonest first for upcoming rides, most recent first for the rest.
    .sort((a, b) => (departsAt(a) - departsAt(b)) * (tab === 'scheduled' ? 1 : -1))

  return (
    <PageContainer wide>
      <PageHeader
        title="My Rides"
        action={
          <ButtonLink to="/driver/post" className="shrink-0">
            <Plus className="size-5" aria-hidden />
            Post a Ride
          </ButtonLink>
        }
      />
      <div className="mb-4 max-w-xl">
        <SegmentedControl
          label="Filter rides"
          options={TABS}
          value={tab}
          onChange={(value) => setParams({ tab: value }, { replace: true })}
        />
      </div>
      {isPending ? (
        <SkeletonList count={2} itemClassName="h-72" className="grid gap-4 md:grid-cols-2" />
      ) : error ? (
        <ErrorState error={error} onRetry={refetch} />
      ) : !rides?.length ? (
        <StateMessage {...EMPTY[tab]} />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {rides.map((ride) => (
            <DriverRideCard key={ride.id} ride={ride} />
          ))}
        </div>
      )}
    </PageContainer>
  )
}
