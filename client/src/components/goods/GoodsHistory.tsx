import { formatDateTime, GOODS_STATUS_LABELS } from '@/lib/goods'
import type { GoodsBooking } from '@/types/goods'

const ACTORS = { customer: 'by the customer', driver: 'by the driver', admin: 'by SeatGo' }

/** Every status the booking has had, oldest first. */
export function GoodsHistory({ history }: { history: GoodsBooking['history'] }) {
  return (
    <ol className="space-y-3 border-l-2 border-line pl-4">
      {history.map(({ status, at, actor }, index) => (
        // The same status can come back, when a driver gives the job up.
        <li key={index}>
          <p className="font-semibold">{GOODS_STATUS_LABELS[status]}</p>
          <p className="text-sm text-muted">
            {formatDateTime(at)}, {ACTORS[actor]}
          </p>
        </li>
      ))}
    </ol>
  )
}
