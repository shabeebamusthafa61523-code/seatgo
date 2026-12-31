import { formatDateTime } from '@/lib/goods'
import type { StatusEvent } from '@/types/service'

const ACTORS = {
  customer: 'by the customer',
  provider: 'by the provider',
  admin: 'by SeatGo',
  system: 'automatically',
}

interface StatusTimelineProps<Status extends string> {
  history: StatusEvent<Status>[]
  labels: Record<Status, string>
}

/** What has happened, oldest first. */
export function StatusTimeline<Status extends string>({ history, labels }: StatusTimelineProps<Status>) {
  return (
    <ol className="space-y-3 border-l-2 border-line pl-4">
      {history.map(({ status, at, actor, note }, index) => (
        // The same status can come back.
        <li key={index}>
          <p className="font-semibold">{labels[status] ?? status}</p>
          <p className="text-sm text-muted">
            {formatDateTime(at)}, {ACTORS[actor]}
          </p>
          {note && <p className="text-sm wrap-break-word">{note}</p>}
        </li>
      ))}
    </ol>
  )
}
