import { ChevronRight, ScrollText, KeyRound, Settings, Wrench, type LucideIcon } from 'lucide-react'
import { Link } from 'react-router-dom'
import { StatGrid, type Stat } from '@/components/admin/StatGrid'
import { SignOutButton } from '@/components/auth/SignOutButton'
import { NotificationsLink } from '@/components/NotificationsLink'
import { PageHeader } from '@/components/ui/PageHeader'
import { Section } from '@/components/ui/Section'
import { SkeletonList } from '@/components/ui/Skeleton'
import { ErrorState } from '@/components/ui/StateMessage'
import { useAdminStats } from '@/hooks/useAdmin'
import { PageContainer } from '@/layouts/PageContainer'
import type { AdminStats } from '@/types/admin'

const getSections = ({ users, verifications, rides, bookings }: AdminStats) =>
  [
    {
      title: 'People',
      stats: [
        ['Passengers', users.passengers, '/admin/users?role=passenger'],
        ['Drivers', users.drivers, '/admin/users?role=driver'],
        ['Suspended', users.suspended, '/admin/users?status=suspended'],
      ],
    },
    {
      title: 'Driver verification',
      stats: [
        ['Waiting for a decision', verifications.pending, '/admin/drivers'],
        ['Verified drivers', verifications.verified, '/admin/drivers?status=verified'],
      ],
    },
    {
      title: 'Rides',
      stats: [
        ['All rides', rides.total, '/admin/rides'],
        ['Upcoming', rides.scheduled, '/admin/rides?status=scheduled'],
        ['On the road', rides.active, '/admin/rides?status=active'],
        ['Completed', rides.completed, '/admin/rides?status=completed'],
        ['Cancelled', rides.cancelled, '/admin/rides?status=cancelled'],
      ],
    },
    {
      title: 'Bookings',
      stats: [
        ['All bookings', bookings.total, '/admin/bookings'],
        ['Awaiting driver', bookings.requested, '/admin/bookings?status=requested'],
        ['Confirmed', bookings.confirmed, '/admin/bookings?status=confirmed'],
        ['Completed', bookings.completed, '/admin/bookings?status=completed'],
        ['Cancelled or rejected', bookings.cancelled, '/admin/bookings'],
      ],
    },
  ] satisfies { title: string; stats: Stat[] }[]

export function AdminOverviewPage() {
  const { data, error, refetch } = useAdminStats()

  return (
    <PageContainer wide>
      <PageHeader
        title="Overview"
        action={<NotificationsLink to="/admin/notifications" className="bg-white text-primary shadow-card md:hidden" />}
      />
      {error ? (
        <ErrorState error={error} onRetry={refetch} />
      ) : !data ? (
        <SkeletonList count={4} itemClassName="h-32" />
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
        <AreaLink to="/admin/activity" icon={ScrollText} label="Admin activity" />
        <AreaLink to="/admin/assistance" icon={Wrench} label="Vehicle assistance" />
        <AreaLink to="/admin/rentals" icon={KeyRound} label="Vehicle rental" />
        <AreaLink to="/admin/settings" icon={Settings} label="Settings" />
        <SignOutButton redirectTo="/login" />
      </div>
    </PageContainer>
  )
}

function AreaLink({ to, icon: Icon, label }: { to: string; icon: LucideIcon; label: string }) {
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
