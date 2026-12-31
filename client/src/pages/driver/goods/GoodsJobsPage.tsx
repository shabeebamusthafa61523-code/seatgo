import { useState } from 'react'
import { Truck } from 'lucide-react'
import { Link } from 'react-router-dom'
import { GoodsStatusBadge } from '@/components/goods/GoodsStatusBadge'
import { Card } from '@/components/ui/Card'
import { PageHeader } from '@/components/ui/PageHeader'
import { SegmentedControl } from '@/components/ui/SegmentedControl'
import { SkeletonList } from '@/components/ui/Skeleton'
import { ErrorState, StateMessage } from '@/components/ui/StateMessage'
import { useGoodsJobs } from '@/hooks/useGoods'
import { PageContainer } from '@/layouts/PageContainer'
import { formatDateTime } from '@/lib/dateTime'
import { formatRupees } from '@/lib/format'
import { getAreaName } from '@/lib/goods'

type Tab = 'active' | 'past'
const TABS: { value: Tab; label: string }[] = [
  { value: 'active', label: 'Active' },
  { value: 'past', label: 'Completed / Cancelled' },
]

export function GoodsJobsPage() {
  const [tab, setTab] = useState<Tab>('active')
  const query = useGoodsJobs({ limit: 50 })

  const items =
    query.data?.items.filter((job) =>
      tab === 'active'
        ? job.status !== 'completed' && job.status !== 'cancelled'
        : job.status === 'completed' || job.status === 'cancelled',
    ) ?? []

  return (
    <PageContainer wide>
      <PageHeader title="My goods jobs" backTo="/driver/goods" />
      <div className="mb-4">
        <SegmentedControl label="Job status" options={TABS} value={tab} onChange={setTab} />
      </div>
      {query.error ? (
        <ErrorState error={query.error} onRetry={query.refetch} />
      ) : !query.data ? (
        <SkeletonList count={3} itemClassName="h-32" />
      ) : items.length === 0 ? (
        <StateMessage
          icon={Truck}
          title={tab === 'active' ? 'No active jobs' : 'No finished jobs yet'}
          body="Accepted jobs and selected quotes will appear here."
        />
      ) : (
        <div className="space-y-3">
          {items.map((job) => (
            <Link key={job.id} to={`/driver/goods/jobs/${job.id}`} className="block">
              <Card>
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-bold">
                      {getAreaName(job.pickup)} → {getAreaName(job.delivery)}
                    </p>
                    <p className="mt-1 text-sm text-muted">
                      {job.vehicleCategory.name} · {job.goods.weightKg} kg · Pickup{' '}
                      {formatDateTime(job.pickupAt)}
                    </p>
                    <p className="mt-1 text-xs text-muted">
                      ID {job.id}
                      {job.price.kind === 'confirmed' ? ` · ${formatRupees(job.price.total)}` : ''}
                    </p>
                  </div>
                  <GoodsStatusBadge status={job.status} />
                </div>
              </Card>
            </Link>
          ))}
        </div>
      )}
    </PageContainer>
  )
}
