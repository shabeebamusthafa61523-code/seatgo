import { CalendarClock, CircleX, Flag, type LucideIcon } from 'lucide-react'
import { useSearchParams } from 'react-router-dom'
import { BookingCard } from '@/components/bookings/BookingCard'
import { ButtonLink } from '@/components/ui/Button'
import { PageHeader } from '@/components/ui/PageHeader'
import { SegmentedControl } from '@/components/ui/SegmentedControl'
import { SkeletonList } from '@/components/ui/Skeleton'
import { ErrorState, StateMessage } from '@/components/ui/StateMessage'
import { useBookings } from '@/hooks/useBookings'
import { RIDES_PATH } from '@/data/services'
import { PageContainer } from '@/layouts/PageContainer'
import { toTimestamp } from '@/lib/date'
import type { Booking, BookingStatus } from '@/types/booking'

type Tab = 'upcoming' | 'completed' | 'cancelled'

const TABS: { value: Tab; label: string }[] = [
  { value: 'upcoming', label: 'Upcoming' },
  { value: 'completed', label: 'Completed' },
  { value: 'cancelled', label: 'Cancelled' },
]

const STATUSES: Record<Tab, BookingStatus[]> = {
  upcoming: ['requested', 'confirmed'],
  completed: ['completed'],
  cancelled: ['cancelled'],
}

const EMPTY: Record<Tab, { icon: LucideIcon; title: string; body: string }> = {
  upcoming: {
    icon: CalendarClock,
    title: 'No upcoming rides',
    body: 'Find a shared taxi and your booking will appear here.',
  },
  completed: {
    icon: Flag,
    title: 'No completed rides',
    body: 'Rides you have finished will appear here.',
  },
  cancelled: {
    icon: CircleX,
    title: 'No cancelled rides',
    body: 'Bookings you cancel will appear here.',
  },
}

const departsAt = ({ ride }: Booking) => toTimestamp(ride.date, ride.departure)

export function MyRidesPage() {
  const [params, setParams] = useSearchParams()
  const tab = TABS.find(({ value }) => value === params.get('tab'))?.value ?? 'upcoming'
  const { data, isPending, error, refetch } = useBookings()

  const bookings = data
    ?.filter(({ status }) => STATUSES[tab].includes(status))
    // Soonest first for upcoming rides, most recent first for past ones.
    .sort((a, b) => (departsAt(a) - departsAt(b)) * (tab === 'upcoming' ? 1 : -1))

  return (
    <PageContainer>
      <PageHeader title="My Rides" />
      <div className="mb-4">
        <SegmentedControl
          label="Filter rides"
          options={TABS}
          value={tab}
          onChange={(value) => setParams({ tab: value }, { replace: true })}
        />
      </div>
      {isPending ? (
        <SkeletonList count={2} itemClassName="h-[280px]" />
      ) : error ? (
        <ErrorState error={error} onRetry={refetch} />
      ) : !bookings?.length ? (
        <StateMessage {...EMPTY[tab]}>
          <ButtonLink to={RIDES_PATH}>Find a ride</ButtonLink>
        </StateMessage>
      ) : (
        <div className="space-y-4">
          {bookings.map((booking) => (
            <BookingCard key={booking.id} booking={booking} />
          ))}
        </div>
      )}
    </PageContainer>
  )
}
