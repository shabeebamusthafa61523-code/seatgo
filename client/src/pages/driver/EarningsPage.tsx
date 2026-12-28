import { IndianRupee } from 'lucide-react'
import { Link } from 'react-router-dom'
import { EarningsChart } from '@/components/driver/EarningsChart'
import { Card } from '@/components/ui/Card'
import { PageHeader } from '@/components/ui/PageHeader'
import { SkeletonList } from '@/components/ui/Skeleton'
import { ErrorState, StateMessage } from '@/components/ui/StateMessage'
import { getPlace } from '@/data/places'
import { useDriverRides } from '@/hooks/useDriver'
import { PageContainer } from '@/layouts/PageContainer'
import { addDays, formatDay, today } from '@/lib/date'
import { departsAt, getRecentCompleted, sumEarnings } from '@/lib/driverRide'
import { formatRupees, pluralize } from '@/lib/format'
import type { DriverRide } from '@/types/driver'

const CHART_DAYS = 7

export function EarningsPage() {
  const { data, isPending, error, refetch } = useDriverRides()

  return (
    <PageContainer wide>
      <PageHeader title="Earnings" description="Estimated from seats you accepted" />
      {isPending ? (
        <SkeletonList count={3} itemClassName="h-52" />
      ) : error ? (
        <ErrorState error={error} onRetry={refetch} />
      ) : (
        <Earnings rides={data} />
      )}
    </PageContainer>
  )
}

function Earnings({ rides }: { rides: DriverRide[] }) {
  const week = getRecentCompleted(rides, CHART_DAYS)
  const completed = rides
    .filter(({ status }) => status === 'completed')
    .sort((a, b) => departsAt(b) - departsAt(a))
  const booked = rides.filter(({ status }) => status === 'scheduled' || status === 'active')
  const days = Array.from({ length: CHART_DAYS }, (_, index) => {
    const date = addDays(today(), index + 1 - CHART_DAYS)
    return { date, amount: sumEarnings(week.filter((ride) => ride.date === date)) }
  })
  const totals = [
    ['Last 30 days', sumEarnings(getRecentCompleted(rides, 30))],
    ['All time', sumEarnings(completed)],
    ['Booked, not yet driven', sumEarnings(booked)],
  ] as const

  return (
    <div className="grid gap-4 lg:grid-cols-2 lg:items-start lg:gap-6">
      <div className="space-y-4">
        <Card>
          <h2 className="text-sm text-muted">Last {CHART_DAYS} days</h2>
          <p className="mb-4 text-4xl font-extrabold tracking-tight">
            {formatRupees(sumEarnings(week))}
          </p>
          <EarningsChart days={days} />
        </Card>
        <Card>
          <dl className="space-y-3">
            {totals.map(([label, amount]) => (
              <div key={label} className="flex items-center justify-between gap-4">
                <dt className="text-muted">{label}</dt>
                <dd className="text-lg font-extrabold">{formatRupees(amount)}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-4 border-t border-line pt-4 text-sm text-muted">
            Passengers pay you directly. SeatGo does not collect or pay out money.
          </p>
        </Card>
      </div>

      {completed.length === 0 ? (
        <StateMessage
          icon={IndianRupee}
          title="No earnings yet"
          body="Completed rides will appear here."
        />
      ) : (
        <Card title="Completed rides">
          <ul className="divide-y divide-line">
            {completed.map((ride) => (
              <li key={ride.id}>
                <Link
                  to={`/driver/rides/${ride.id}`}
                  className="flex min-h-16 items-center justify-between gap-3 py-2 transition hover:text-primary-dark"
                >
                  <span className="min-w-0">
                    <span className="block font-semibold">
                      {getPlace(ride.from).name} to {getPlace(ride.to).name}
                    </span>
                    <span className="block text-sm text-muted">
                      {formatDay(ride.date)}, {pluralize(ride.bookedSeats, 'seat')}
                    </span>
                  </span>
                  <span className="shrink-0 font-bold">{formatRupees(ride.earnings)}</span>
                </Link>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </div>
  )
}
