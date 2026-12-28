import { Inbox } from 'lucide-react'
import { useSearchParams } from 'react-router-dom'
import { RequestCard } from '@/components/driver/RequestCard'
import { PageHeader } from '@/components/ui/PageHeader'
import { SegmentedControl } from '@/components/ui/SegmentedControl'
import { SkeletonList } from '@/components/ui/Skeleton'
import { ErrorState, StateMessage } from '@/components/ui/StateMessage'
import { useBookingRequests } from '@/hooks/useDriver'
import { PageContainer } from '@/layouts/PageContainer'
import { departsAt } from '@/lib/driverRide'
import type { BookingRequest } from '@/types/driver'

type Tab = 'pending' | 'accepted' | 'past'

const TABS: { value: Tab; label: string }[] = [
  { value: 'pending', label: 'New' },
  { value: 'accepted', label: 'Accepted' },
  { value: 'past', label: 'Past' },
]

const EMPTY: Record<Tab, { title: string; body: string }> = {
  pending: { title: 'No requests waiting', body: 'New booking requests will appear here.' },
  accepted: {
    title: 'No accepted passengers',
    body: 'Passengers you accept for upcoming rides will appear here.',
  },
  past: { title: 'Nothing here yet', body: 'Rejected requests and past passengers will appear here.' },
}

function getTab({ status, ride }: BookingRequest): Tab {
  if (status === 'pending') return 'pending'
  const isOpen = ride.status === 'scheduled' || ride.status === 'active'
  return status === 'accepted' && isOpen ? 'accepted' : 'past'
}

export function DriverBookingsPage() {
  const [params, setParams] = useSearchParams()
  const tab = TABS.find(({ value }) => value === params.get('tab'))?.value ?? 'pending'
  const { data, isPending, error, refetch } = useBookingRequests()

  const requests = data
    ?.filter((request) => getTab(request) === tab)
    .sort((a, b) => (departsAt(a.ride) - departsAt(b.ride)) * (tab === 'past' ? -1 : 1))

  return (
    <PageContainer wide>
      <PageHeader title="Bookings" description="Passengers asking to ride with you" />
      <div className="mb-4 max-w-md">
        <SegmentedControl
          label="Filter bookings"
          options={TABS}
          value={tab}
          onChange={(value) => setParams({ tab: value }, { replace: true })}
        />
      </div>
      {isPending ? (
        <SkeletonList count={2} itemClassName="h-72" className="grid gap-4 md:grid-cols-2" />
      ) : error ? (
        <ErrorState error={error} onRetry={refetch} />
      ) : !requests?.length ? (
        <StateMessage icon={Inbox} {...EMPTY[tab]} />
      ) : (
        <div className="grid items-start gap-4 md:grid-cols-2">
          {requests.map((request) => (
            <RequestCard key={request.id} request={request} />
          ))}
        </div>
      )}
    </PageContainer>
  )
}
