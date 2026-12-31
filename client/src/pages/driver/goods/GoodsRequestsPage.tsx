import { useState } from 'react'
import { Package } from 'lucide-react'
import { Link } from 'react-router-dom'
import { Badge } from '@/components/ui/Badge'
import { Card } from '@/components/ui/Card'
import { PageHeader } from '@/components/ui/PageHeader'
import { SegmentedControl } from '@/components/ui/SegmentedControl'
import { SkeletonList } from '@/components/ui/Skeleton'
import { ErrorState, StateMessage } from '@/components/ui/StateMessage'
import { useGoodsRequests } from '@/hooks/useGoods'
import { PageContainer } from '@/layouts/PageContainer'
import { formatDateTime } from '@/lib/dateTime'
import { formatRupees } from '@/lib/format'
import { getAreaName } from '@/lib/goods'
import type { PricingMode } from '@/types/goods'

type ModeFilter = 'all' | PricingMode

const MODE_OPTIONS: { value: ModeFilter; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'fixed', label: 'Fixed price' },
  { value: 'quote', label: 'Quotes' },
]

export function GoodsRequestsPage() {
  const [mode, setMode] = useState<ModeFilter>('all')
  const query = useGoodsRequests(mode === 'all' ? {} : { mode })

  return (
    <PageContainer wide>
      <PageHeader
        title="Goods requests"
        description="Requests matching your area and approved vehicles"
        backTo="/driver/goods"
      />
      <div className="mb-4">
        <SegmentedControl label="Request type" options={MODE_OPTIONS} value={mode} onChange={setMode} />
      </div>
      {query.error ? (
        <ErrorState error={query.error} onRetry={query.refetch} />
      ) : !query.data ? (
        <SkeletonList count={3} itemClassName="h-32" />
      ) : query.data.items.length === 0 ? (
        <StateMessage
          icon={Package}
          title="No matching requests"
          body="Make sure you are verified, set as available, and have an approved vehicle with current insurance."
        />
      ) : (
        <div className="space-y-3">
          {query.data.items.map((req) => (
            <Link key={req.id} to={`/driver/goods/requests/${req.id}`} className="block">
              <Card>
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-bold">
                      {getAreaName(req.pickup)} → {getAreaName(req.delivery)}
                    </p>
                    <p className="mt-1 text-sm text-muted">
                      {req.vehicleCategory.name} · {req.goods.weightKg} kg · {req.goods.itemCount}{' '}
                      {req.goods.itemCount === 1 ? 'item' : 'items'}
                    </p>
                    <p className="mt-1 text-sm">{req.goods.description}</p>
                    <p className="mt-1 text-xs text-muted">
                      Pickup {formatDateTime(req.pickupAt)} · ID {req.id}
                    </p>
                  </div>
                  <div className="flex shrink-0 flex-col items-end gap-1.5">
                    {req.price.kind === 'estimated' ? (
                      <Badge tone="green">{formatRupees(req.price.total)}</Badge>
                    ) : (
                      <Badge tone="amber">{req.quote ? `Quoted ${formatRupees(req.quote.total)}` : 'Quote needed'}</Badge>
                    )}
                  </div>
                </div>
              </Card>
            </Link>
          ))}
        </div>
      )}
    </PageContainer>
  )
}
