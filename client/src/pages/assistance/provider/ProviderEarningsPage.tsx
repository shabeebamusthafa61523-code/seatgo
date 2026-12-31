import { DataTable } from '@/components/service/DataTable'
import { QueryStates } from '@/components/service/QueryStates'
import { ReviewList } from '@/components/service/ReviewList'
import { StatTiles } from '@/components/service/StatTiles'
import { Card } from '@/components/ui/Card'
import { PageHeader } from '@/components/ui/PageHeader'
import { Section } from '@/components/ui/Section'
import { useServiceQuery } from '@/hooks/useService'
import { PageContainer } from '@/layouts/PageContainer'
import { formatRupees } from '@/lib/format'
import { formatDateTime } from '@/lib/goods'
import { providerApi } from '@/services/assistance.api'

export function ProviderEarningsPage() {
  const earnings = useServiceQuery(providerApi.earnings)
  const reviews = useServiceQuery(providerApi.reviews, undefined, { page: 1 })
  return (
    <PageContainer>
      <PageHeader title="Earnings and ratings" backTo="/assistance/provider" />
      <div className="space-y-6">
        <QueryStates query={earnings}>
          {({ today, month, total, jobs }) => (
            <>
              <StatTiles
                items={[
                  ['Today', formatRupees(today)],
                  ['This month', formatRupees(month)],
                  ['In total', formatRupees(total)],
                ]}
              />
              <Section title="Finished jobs">
                <DataTable
                  caption="Finished jobs"
                  rows={jobs}
                  getKey={({ id }) => id}
                  empty="No finished jobs yet."
                  columns={[
                    { label: 'Job', render: ({ service, id }) => `${service}, ${id}` },
                    { label: 'Finished', render: ({ completedAt }) => formatDateTime(completedAt) },
                    { label: 'Earned', isNumber: true, render: ({ amount }) => formatRupees(amount) },
                  ]}
                />
              </Section>
            </>
          )}
        </QueryStates>
        <Card title="Ratings">
          <QueryStates query={reviews}>{({ items }) => <ReviewList reviews={items} />}</QueryStates>
        </Card>
      </div>
    </PageContainer>
  )
}
