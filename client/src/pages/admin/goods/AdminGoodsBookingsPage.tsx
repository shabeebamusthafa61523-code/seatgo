import { AdminList, AdminRow } from '@/components/admin/AdminList'
import { SearchField } from '@/components/admin/SearchField'
import { GoodsStatusBadge } from '@/components/goods/GoodsStatusBadge'
import { PageHeader } from '@/components/ui/PageHeader'
import { SelectField } from '@/components/ui/SelectField'
import { useListParams } from '@/hooks/useAdmin'
import { useAdminGoodsBookings } from '@/hooks/useAdminGoods'
import { PageContainer } from '@/layouts/PageContainer'
import { describePrice, formatDateTime, getAreaName, GOODS_STATUS_LABELS } from '@/lib/goods'

const STATUSES = [
  { value: '', label: 'Any status' },
  ...Object.entries(GOODS_STATUS_LABELS).map(([value, label]) => ({ value, label })),
]
const MODES = [
  { value: '', label: 'Any price type' },
  { value: 'fixed', label: 'Set price' },
  { value: 'quote', label: 'Quotes' },
]

export function AdminGoodsBookingsPage() {
  const params = useListParams()
  const [search, status, mode] = ['search', 'status', 'mode'].map(params.get)
  const query = useAdminGoodsBookings({ page: params.page, search, status, mode })

  return (
    <PageContainer wide>
      <PageHeader title="Goods bookings" description="Newest first" backTo="/admin/goods" />
      <div className="mb-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-[2fr_1fr_1fr]">
        <div className="sm:col-span-2 lg:col-span-1">
          <SearchField
            label="Search"
            placeholder="Booking ID or contact’s name"
            value={search}
            onSearch={(value) => params.set({ search: value })}
          />
        </div>
        <SelectField
          label="Status"
          options={STATUSES}
          value={status ?? ''}
          onChange={(event) => params.set({ status: event.target.value })}
        />
        <SelectField
          label="Price type"
          options={MODES}
          value={mode ?? ''}
          onChange={(event) => params.set({ mode: event.target.value })}
        />
      </div>
      <AdminList
        query={query}
        empty="No goods bookings match this search."
        onPage={(page) => params.set({ page: String(page) })}
      >
        {(booking) => (
          <AdminRow
            to={`/admin/goods/bookings/${booking.id}`}
            title={`${booking.customer.name}, ${booking.id}`}
            body={`${getAreaName(booking.pickup)} to ${getAreaName(booking.delivery)}, ${formatDateTime(booking.pickupAt)}, ${describePrice(booking.price)}`}
            badge={<GoodsStatusBadge status={booking.status} />}
          />
        )}
      </AdminList>
    </PageContainer>
  )
}
