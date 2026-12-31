import { AdminList, AdminRow } from '@/components/admin/AdminList'
import { PageHeader } from '@/components/ui/PageHeader'
import { useListParams } from '@/hooks/useAdmin'
import { useGoodsAudit } from '@/hooks/useAdminGoods'
import { PageContainer } from '@/layouts/PageContainer'
import { formatTimeAgo } from '@/lib/date'
import type { GoodsAuditAction, GoodsAuditEntry } from '@/types/adminGoods'

const LABELS: Record<GoodsAuditAction, string> = {
  'goods_provider.verified': 'Verified a provider',
  'goods_provider.rejected': 'Refused a provider',
  'goods_provider.suspended': 'Suspended a provider',
  'goods_provider.reactivated': 'Lifted a suspension',
  'goods_vehicle.approved': 'Approved a vehicle',
  'goods_vehicle.rejected': 'Rejected a vehicle',
  'goods_category.created': 'Added a vehicle type',
  'goods_category.updated': 'Changed a vehicle type',
  'goods_booking.cancelled': 'Cancelled a booking',
  'goods_booking.delivered': 'Marked a booking as delivered',
  'goods_booking.completed': 'Completed a booking',
  'goods_file.accessed': 'Viewed a photo',
  'goods_complaint.updated': 'Changed a complaint',
}

/** The target is a record ID, which only providers are opened by. */
function getPath({ action, targetId, summary }: GoodsAuditEntry): string {
  const [subject] = action.split('.')
  if (subject === 'goods_provider' || subject === 'goods_vehicle') return `providers/${targetId}`
  // The summary of these is the booking ID.
  if (subject === 'goods_booking' || subject === 'goods_file') return `bookings/${summary}`
  return subject === 'goods_category' ? 'categories' : 'complaints?status=all'
}

/** Changes to a vehicle type are recorded as raw data, so the marks around the values are removed. */
const getReason = ({ action, reason = '' }: GoodsAuditEntry) =>
  action.startsWith('goods_category.')
    ? reason.replace(/[{}"]/g, '').replace(/([,:])(?=\S)/g, '$1 ')
    : reason

export function AdminGoodsActivityPage() {
  const params = useListParams()
  const query = useGoodsAudit({ page: params.page })

  return (
    <PageContainer wide>
      <PageHeader
        title="Goods activity"
        description="What admins did, newest first"
        backTo="/admin/goods"
      />
      <AdminList
        query={query}
        empty="Decisions about goods transport will appear here."
        onPage={(page) => params.set({ page: String(page) })}
      >
        {(entry) => (
          <AdminRow
            to={`/admin/goods/${getPath(entry)}`}
            // A newer API may record actions this page does not know.
            title={LABELS[entry.action] ?? 'Other change'}
            body={[
              entry.summary,
              `${entry.adminName}, ${formatTimeAgo(entry.createdAt)}`,
              getReason(entry),
            ]
              .filter(Boolean)
              .join('. ')}
          />
        )}
      </AdminList>
    </PageContainer>
  )
}
