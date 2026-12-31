import type { ReactNode } from 'react'
import { Badge } from '@/components/ui/Badge'
import { formatRupees } from '@/lib/format'
import type { ExtraCharge } from '@/types/assistance'

const LOOKS = {
  waiting: { label: 'Waiting for an answer', tone: 'amber' },
  approved: { label: 'Approved', tone: 'green' },
  declined: { label: 'Declined', tone: 'grey' },
} as const

interface ExtraChargesProps {
  extras: ExtraCharge[]
  /** Buttons for a charge that waits for an answer. */
  renderActions?: (extra: ExtraCharge) => ReactNode
}

export function ExtraCharges({ extras, renderActions }: ExtraChargesProps) {
  return (
    <ul className="divide-y divide-line">
      {extras.map((extra) => (
        <li key={extra.id} className="py-3 first:pt-0 last:pb-0">
          <div className="flex items-start justify-between gap-3">
            <p className="text-lg font-extrabold">{formatRupees(extra.total)}</p>
            <Badge tone={LOOKS[extra.status].tone}>{LOOKS[extra.status].label}</Badge>
          </div>
          <p className="text-[15px] wrap-break-word">{extra.reason}</p>
          <p className="text-sm text-muted">
            {extra.lines.map(({ label, amount }) => `${label} ${formatRupees(amount)}`).join(', ')}
          </p>
          {extra.status === 'waiting' && renderActions?.(extra)}
        </li>
      ))}
    </ul>
  )
}
