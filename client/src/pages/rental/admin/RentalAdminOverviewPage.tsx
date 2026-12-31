import { StatGrid } from '@/components/admin/StatGrid'
import { QueryStates } from '@/components/service/QueryStates'
import { ReportCard } from '@/components/service/ReportCard'
import { StatTiles } from '@/components/service/StatTiles'
import { PageHeader } from '@/components/ui/PageHeader'
import { Section } from '@/components/ui/Section'
import { useServiceQuery } from '@/hooks/useService'
import { PageContainer } from '@/layouts/PageContainer'
import { formatRupees } from '@/lib/format'
import { rentalAdminApi } from '@/services/rental.api'

const BASE = '/admin/rentals'

export function RentalAdminOverviewPage() {
  const query = useServiceQuery(rentalAdminApi.stats)
  return (
    <PageContainer wide>
      <PageHeader title="Vehicle rental" backTo="/admin" />
      <div className="space-y-6">
        <QueryStates query={query}>
          {(stats) => (
            <>
              <Section title="Needs you">
                <StatGrid
                  stats={[
                    ['Operators to check', stats.operatorsToCheck, `${BASE}/operators?status=pending`],
                    ['Vehicles to check', stats.vehiclesToCheck, `${BASE}/vehicles?status=pending`],
                    ['Customers to check', stats.rentersToCheck, `${BASE}/renters?status=pending`],
                    ['Papers ending soon', stats.papersExpiring, `${BASE}/vehicles?status=expiring`],
                    ['Open damage claims', stats.openClaims, `${BASE}/claims`],
                    ['Open complaints', stats.openComplaints, `${BASE}/complaints`],
                    ['Late returns', stats.overdueBookings, `${BASE}/bookings?status=overdue`],
                  ]}
                />
              </Section>
              <Section title="Business">
                <StatGrid
                  stats={[
                    ['Operators', stats.operators, `${BASE}/operators`],
                    ['Verified operators', stats.verifiedOperators, `${BASE}/operators?status=verified`],
                    ['Vehicles', stats.vehicles, `${BASE}/vehicles`],
                    ['Active bookings', stats.activeBookings, `${BASE}/bookings?status=handed_over`],
                    ['Upcoming bookings', stats.upcomingBookings, `${BASE}/bookings?status=confirmed`],
                    ['Cancelled bookings', stats.cancelledBookings, `${BASE}/bookings?status=cancelled`],
                  ]}
                />
              </Section>
              <Section title="Money">
                <StatTiles
                  items={[
                    ['Rent paid', formatRupees(stats.revenue)],
                    ['SeatGo commission', formatRupees(stats.commission)],
                    ['Transactions', stats.transactions.toLocaleString('en-IN')],
                  ]}
                />
              </Section>
            </>
          )}
        </QueryStates>
        <ReportCard endpoint={rentalAdminApi.report} />
      </div>
    </PageContainer>
  )
}
