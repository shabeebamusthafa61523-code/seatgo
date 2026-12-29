import { AdminList, AdminRow } from '@/components/admin/AdminList'
import { BookingBadge } from '@/components/admin/badges'
import { SearchField } from '@/components/admin/SearchField'
import { PageHeader } from '@/components/ui/PageHeader'
import { SelectField } from '@/components/ui/SelectField'
import { getPlace } from '@/data/places'
import { useAdminBookings, useListParams } from '@/hooks/useAdmin'
import { PageContainer } from '@/layouts/PageContainer'
import { formatDay } from '@/lib/date'
import { pluralize } from '@/lib/format'

const STATUSES = [
  { value: '', label: 'Any status' },
  { value: 'requested', label: 'Awaiting driver' },
  { value: 'confirmed', label: 'Confirmed' },
  { value: 'completed', label: 'Completed' },
  { value: 'rejected', label: 'Rejected' },
  { value: 'cancelled', label: 'Cancelled' },
]

export function AdminBookingsPage() {
  const params = useListParams()
  const [search, status] = ['search', 'status'].map(params.get)
  const query = useAdminBookings({ page: params.page, search, status })

  return (
    <PageContainer wide>
      <PageHeader title="Bookings" description="Newest first" />
      <div className="mb-4 grid gap-3 sm:grid-cols-[2fr_1fr]">
        <SearchField
          label="Search"
          placeholder="Booking ID or passenger’s name"
          value={search}
          onSearch={(value) => params.set({ search: value })}
        />
        <SelectField
          label="Status"
          options={STATUSES}
          value={status ?? ''}
          onChange={(event) => params.set({ status: event.target.value })}
        />
      </div>
      <AdminList
        query={query}
        empty="No bookings match this search."
        onPage={(page) => params.set({ page: String(page) })}
      >
        {({ id, passenger, ride, seats, status: bookingStatus }) => (
          <AdminRow
            to={`/admin/bookings/${id}`}
            title={`${passenger.name}, ${id}`}
            body={
              ride
                ? `${getPlace(ride.from).name} to ${getPlace(ride.to).name}, ${formatDay(ride.date)}, ${pluralize(seats, 'seat')}`
                : pluralize(seats, 'seat')
            }
            badge={<BookingBadge status={bookingStatus} />}
          />
        )}
      </AdminList>
    </PageContainer>
  )
}
