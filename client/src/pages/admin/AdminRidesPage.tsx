import { AdminList, AdminRow } from '@/components/admin/AdminList'
import { SearchField } from '@/components/admin/SearchField'
import { RideStatusBadge } from '@/components/driver/RideStatusBadge'
import { PageHeader } from '@/components/ui/PageHeader'
import { SelectField } from '@/components/ui/SelectField'
import { TextField } from '@/components/ui/TextField'
import { getPlace } from '@/data/places'
import { useAdminRides, useListParams } from '@/hooks/useAdmin'
import { PageContainer } from '@/layouts/PageContainer'
import { formatDay, formatTime } from '@/lib/date'

const STATUSES = [
  { value: '', label: 'Any status' },
  { value: 'scheduled', label: 'Upcoming' },
  { value: 'active', label: 'On the road' },
  { value: 'completed', label: 'Completed' },
  { value: 'cancelled', label: 'Cancelled' },
]

export function AdminRidesPage() {
  const params = useListParams()
  const [search, status, date] = ['search', 'status', 'date'].map(params.get)
  const query = useAdminRides({ page: params.page, search, status, date })

  return (
    <PageContainer wide>
      <PageHeader title="Rides" description="Latest departure first" />
      <div className="mb-4 grid gap-3 sm:grid-cols-[2fr_1fr_1fr]">
        <SearchField
          label="Search"
          placeholder="Driver’s name"
          value={search}
          onSearch={(value) => params.set({ search: value })}
        />
        <SelectField
          label="Status"
          options={STATUSES}
          value={status ?? ''}
          onChange={(event) => params.set({ status: event.target.value })}
        />
        <TextField
          label="Date"
          type="date"
          value={date ?? ''}
          onChange={(event) => params.set({ date: event.target.value })}
        />
      </div>
      <AdminList
        query={query}
        empty="No rides match this search."
        onPage={(page) => params.set({ page: String(page) })}
      >
        {(ride) => (
          <AdminRow
            to={`/admin/rides/${ride.id}`}
            title={`${getPlace(ride.from).name} to ${getPlace(ride.to).name}`}
            body={`${formatDay(ride.date)}, ${formatTime(ride.departure)}, ${ride.driver.name}, ${ride.bookedSeats} of ${ride.offeredSeats} booked`}
            badge={<RideStatusBadge ride={ride} />}
          />
        )}
      </AdminList>
    </PageContainer>
  )
}
