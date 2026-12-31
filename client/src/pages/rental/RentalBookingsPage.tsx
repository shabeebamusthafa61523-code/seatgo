import { AdminList, AdminRow } from '@/components/admin/AdminList'
import { RentalBadge } from '@/components/rental/RentalBadge'
import { PageHeader } from '@/components/ui/PageHeader'
import { SegmentedControl } from '@/components/ui/SegmentedControl'
import { useListParams } from '@/hooks/useAdmin'
import { useServiceQuery } from '@/hooks/useService'
import { PageContainer } from '@/layouts/PageContainer'
import { formatDateTime } from '@/lib/goods'
import { renterApi } from '@/services/rental.api'

const TABS = [
  { value: 'upcoming', label: 'Upcoming' },
  { value: 'active', label: 'Active' },
  { value: 'past', label: 'Past' },
]

export function RentalBookingsPage() {
  const params = useListParams()
  const status = params.get('status') ?? 'upcoming'
  const query = useServiceQuery(renterApi.bookings, undefined, { page: params.page, status })
  return (
    <PageContainer>
      <PageHeader title="My rentals" backTo="/rental" />
      <div className="mb-4">
        <SegmentedControl label="Rentals" options={TABS} value={status} onChange={(value) => params.set({ status: value })} />
      </div>
      <AdminList query={query} empty="No rentals here." onPage={(page) => params.set({ page: String(page) })}>
        {({ id, vehicle, startsAt, status: bookingStatus }) => (
          <AdminRow
            to={`/rental/bookings/${id}`}
            title={vehicle.name}
            body={`${formatDateTime(startsAt)}, ${id}`}
            badge={<RentalBadge status={bookingStatus} />}
          />
        )}
      </AdminList>
    </PageContainer>
  )
}
