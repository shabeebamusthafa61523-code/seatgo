import { ChevronRight, PackageOpen, Plus } from 'lucide-react'
import { Link } from 'react-router-dom'
import { GoodsStatusBadge } from '@/components/goods/GoodsStatusBadge'
import { Button, ButtonLink } from '@/components/ui/Button'
import { PageHeader } from '@/components/ui/PageHeader'
import { SelectField } from '@/components/ui/SelectField'
import { SkeletonList } from '@/components/ui/Skeleton'
import { ErrorState, StateMessage } from '@/components/ui/StateMessage'
import { useListParams } from '@/hooks/useAdmin'
import { useGoodsBookings } from '@/hooks/useGoodsBookings'
import { PageContainer } from '@/layouts/PageContainer'
import {
  describePickupTime,
  describePrice,
  getAreaName,
  GOODS_STATUS_LABELS,
  GOODS_TYPE_LABELS,
} from '@/lib/goods'
import type { GoodsBooking } from '@/types/goods'

const STATUSES = [
  { value: '', label: 'All bookings' },
  ...Object.entries(GOODS_STATUS_LABELS).map(([value, label]) => ({ value, label })),
]

export function GoodsBookingsPage() {
  const params = useListParams()
  const status = params.get('status')
  const { data, error, refetch } = useGoodsBookings({ page: params.page, status })
  const pages = data ? Math.max(1, Math.ceil(data.total / data.limit)) : 1

  return (
    <PageContainer>
      <PageHeader
        title="Goods transport"
        description="Send furniture, parcels, produce and more"
        backTo="/"
      />
      <ButtonLink to="/goods/new" className="mb-6 min-h-14 w-full text-base">
        <Plus className="size-5" aria-hidden />
        Book a goods vehicle
      </ButtonLink>
      {(status || (data && data.total > 0)) && (
        <div className="mb-4">
          <SelectField
            label="Your bookings"
            options={STATUSES}
            value={status ?? ''}
            onChange={(event) => params.set({ status: event.target.value })}
          />
        </div>
      )}
      {error ? (
        <ErrorState error={error} onRetry={refetch} />
      ) : !data ? (
        <SkeletonList count={3} itemClassName="h-32" />
      ) : data.items.length === 0 ? (
        <StateMessage
          icon={PackageOpen}
          title={status ? 'Nothing to show' : 'No goods bookings yet'}
          body={
            status
              ? 'None of your bookings has this status.'
              : 'Bookings you make will appear here, with their quotes and progress.'
          }
        />
      ) : (
        <ul className="space-y-3">
          {data.items.map((booking) => (
            <li key={booking.id}>
              <BookingRow booking={booking} />
            </li>
          ))}
        </ul>
      )}
      {pages > 1 && (
        <nav aria-label="Pages" className="mt-4 flex items-center justify-between gap-3">
          <Button
            variant="secondary"
            disabled={params.page <= 1}
            onClick={() => params.set({ page: String(params.page - 1) })}
          >
            Previous
          </Button>
          <span className="text-sm text-muted">
            Page {params.page} of {pages}
          </span>
          <Button
            variant="secondary"
            disabled={params.page >= pages}
            onClick={() => params.set({ page: String(params.page + 1) })}
          >
            Next
          </Button>
        </nav>
      )}
    </PageContainer>
  )
}

function BookingRow({ booking }: { booking: GoodsBooking }) {
  const { id, pickup, delivery, goods, price, status } = booking
  return (
    <Link
      to={`/goods/bookings/${id}`}
      className="block rounded-card bg-white p-4 shadow-card transition hover:shadow-raised"
    >
      <span className="flex items-start justify-between gap-3">
        <span className="min-w-0 font-bold wrap-break-word">
          {getAreaName(pickup)} to {getAreaName(delivery)}
        </span>
        <GoodsStatusBadge status={status} />
      </span>
      <span className="mt-1 block text-sm text-muted">
        {GOODS_TYPE_LABELS[goods.type]} · {describePickupTime(booking)}
      </span>
      <span className="mt-3 flex items-center justify-between gap-3">
        <span className="font-extrabold">{describePrice(price)}</span>
        <ChevronRight className="size-5 text-muted" aria-hidden />
      </span>
    </Link>
  )
}
