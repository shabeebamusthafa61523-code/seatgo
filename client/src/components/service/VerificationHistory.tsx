import { ItemBadge, ReviewBadge } from '@/components/service/badges'
import { formatDateTime } from '@/lib/goods'
import type { ItemStatus, ReviewStatus } from '@/types/service'

export interface HistoryItem {
  id: string
  subject: string
  status: ReviewStatus | ItemStatus
  reason?: string
  at: number
}

const isItem = (status: HistoryItem['status']): status is ItemStatus =>
  status === 'approved' || status === 'pending' || status === 'rejected'

export function VerificationHistory({ items }: { items: HistoryItem[] }) {
  if (items.length === 0) return <p className="text-sm text-muted">Nothing has been checked yet.</p>
  return (
    <ul className="divide-y divide-line">
      {items.map(({ id, subject, status, reason, at }) => (
        <li key={id} className="flex items-start justify-between gap-3 py-3 first:pt-0 last:pb-0">
          <div className="min-w-0">
            <p className="font-semibold">{subject}</p>
            <p className="text-sm text-muted">{formatDateTime(at)}</p>
            {reason && <p className="text-sm wrap-break-word">{reason}</p>}
          </div>
          {isItem(status) ? <ItemBadge status={status} /> : <ReviewBadge status={status} />}
        </li>
      ))}
    </ul>
  )
}
