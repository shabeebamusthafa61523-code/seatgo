import { DetailList } from '@/components/ui/DetailList'
import { formatRupees } from '@/lib/format'
import type { Price } from '@/types/service'

const TOTAL: Record<Price['kind'], string> = {
  estimate: 'Estimated total',
  quote: 'Quoted total',
  agreed: 'Agreed total',
  final: 'Final total',
}

/** Always says whether the total is agreed. */
export function PriceBreakdown({ price: { kind, lines, total } }: { price: Price }) {
  return (
    <>
      <DetailList items={lines.map(({ label, amount }) => [label, formatRupees(amount)])} />
      <p className="mt-3 flex justify-between gap-4 border-t border-line pt-3 font-bold">
        <span>{TOTAL[kind]}</span>
        <span className="text-lg font-extrabold">{formatRupees(total)}</span>
      </p>
      {(kind === 'estimate' || kind === 'quote') && (
        <p className="mt-1 text-sm text-muted">You have not agreed to this price yet.</p>
      )}
    </>
  )
}
