import type { ReactNode } from 'react'
import { OpenFileButton } from '@/components/admin/OpenFileButton'
import { Badge } from '@/components/ui/Badge'
import { formatRupees } from '@/lib/format'
import { CLAIM_STATES } from '@/lib/rental'
import type { DamageClaim } from '@/types/rental'

interface ClaimDetailsProps {
  claim: DamageClaim
  getUrl: (fileId: string) => Promise<string>
  children?: ReactNode
}

export function ClaimDetails({ claim, getUrl, children }: ClaimDetailsProps) {
  const { amount, description, status, response, decision, photoIds } = claim
  const isOpen = status === 'submitted' || status === 'contested'
  return (
    <article className="py-3 first:pt-0 last:pb-0">
      <div className="flex items-start justify-between gap-3">
        <h3 className="text-lg font-extrabold">{formatRupees(amount)}</h3>
        <Badge tone={isOpen ? 'amber' : 'grey'}>{CLAIM_STATES[status]}</Badge>
      </div>
      <p className="wrap-break-word whitespace-pre-line">{description}</p>
      <div className="flex flex-wrap gap-x-5">
        {photoIds.map((id, index) => (
          <OpenFileButton key={id} label={`Damage photo ${index + 1}`} getUrl={() => getUrl(id)} />
        ))}
      </div>
      {response && (
        <p className="wrap-break-word">
          <span className="font-semibold">Customer: </span>
          {response}
        </p>
      )}
      {decision && (
        <p className="mt-2 rounded-xl bg-mint p-3 wrap-break-word">
          <span className="font-semibold">SeatGo keeps {formatRupees(decision.amount)}: </span>
          {decision.reason}
        </p>
      )}
      {children}
    </article>
  )
}
