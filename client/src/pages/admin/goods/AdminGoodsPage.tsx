import { ChevronRight, IndianRupee, ScrollText, type LucideIcon } from 'lucide-react'
import { Link } from 'react-router-dom'
import { StatGrid, type Stat } from '@/components/admin/StatGrid'
import { PageHeader } from '@/components/ui/PageHeader'
import { Section } from '@/components/ui/Section'
import { SkeletonList } from '@/components/ui/Skeleton'
import { ErrorState } from '@/components/ui/StateMessage'
import { useGoodsStats } from '@/hooks/useAdminGoods'
import { PageContainer } from '@/layouts/PageContainer'
import type { GoodsStats } from '@/types/adminGoods'

const HOME = '/admin/goods'

const getSections = ({ bookings, providers, vehiclesToReview, openComplaints }: GoodsStats) =>
  [
    {
      title: 'Needs attention',
      stats: [
        ['Providers to check', providers.pending, `${HOME}/providers`],
        ['Vehicles not approved yet', vehiclesToReview, `${HOME}/vehicles`],
        ['Unfinished complaints', openComplaints, `${HOME}/complaints`],
      ],
    },
    {
      title: 'Bookings',
      stats: [
        ['All bookings', bookings.total, `${HOME}/bookings`],
        // Groups of statuses, which the list cannot filter by.
        ['Waiting for a driver or quote', bookings.open, `${HOME}/bookings`],
        ['Jobs under way', bookings.current, `${HOME}/bookings`],
        ['Completed', bookings.completed, `${HOME}/bookings?status=completed`],
        ['Cancelled', bookings.cancelled, `${HOME}/bookings?status=cancelled`],
      ],
    },
    {
      title: 'Providers',
      stats: [
        ['Verified', providers.verified, `${HOME}/providers?show=verified`],
        ['Suspended', providers.suspended, `${HOME}/providers?show=suspended`],
      ],
    },
  ] satisfies { title: string; stats: Stat[] }[]

export function AdminGoodsPage() {
  const { data, error, refetch } = useGoodsStats()

  return (
    <PageContainer wide>
      <PageHeader title="Goods transport" description="Providers, bookings and prices" />
      {error ? (
        <ErrorState error={error} onRetry={refetch} />
      ) : !data ? (
        <SkeletonList count={3} itemClassName="h-32" />
      ) : (
        <div className="space-y-6">
          {getSections(data).map(({ title, stats }) => (
            <Section key={title} title={title}>
              <StatGrid stats={stats} />
            </Section>
          ))}
        </div>
      )}
      <div className="mt-6 grid gap-4 sm:grid-cols-2">
        <PageLink to={`${HOME}/categories`} icon={IndianRupee} label="Vehicle types and prices" />
        <PageLink to={`${HOME}/activity`} icon={ScrollText} label="Goods activity" />
      </div>
    </PageContainer>
  )
}

function PageLink({ to, icon: Icon, label }: { to: string; icon: LucideIcon; label: string }) {
  return (
    <Link
      to={to}
      className="flex min-h-14 items-center gap-3 rounded-card bg-white p-4 font-bold shadow-card transition hover:shadow-raised"
    >
      <Icon className="size-5 text-primary" aria-hidden />
      <span className="flex-1">{label}</span>
      <ChevronRight className="size-5 text-muted" aria-hidden />
    </Link>
  )
}
