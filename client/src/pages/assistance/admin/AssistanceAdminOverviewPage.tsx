import { StatGrid } from '@/components/admin/StatGrid'
import { QueryStates } from '@/components/service/QueryStates'
import { ReportCard } from '@/components/service/ReportCard'
import { PageHeader } from '@/components/ui/PageHeader'
import { useServiceQuery } from '@/hooks/useService'
import { PageContainer } from '@/layouts/PageContainer'
import { adminApi } from '@/services/assistance.api'

const REQUESTS = '/admin/assistance/requests'
const PROVIDERS = '/admin/assistance/providers'

export function AssistanceAdminOverviewPage() {
  const query = useServiceQuery(adminApi.stats, undefined, undefined, { refreshMs: 30_000 })
  return (
    <PageContainer wide>
      <PageHeader title="Vehicle assistance" backTo="/admin" />
      <div className="space-y-6">
        <QueryStates query={query}>
          {(stats) => (
            <StatGrid
              stats={[
                ['Need an operator', stats.escalated, `${REQUESTS}?status=needs_operator`],
                ['Without a provider', stats.unassigned, `${REQUESTS}?status=searching`],
                ['Active', stats.active, '/admin/assistance/board'],
                ['Providers online', stats.providersOnline, '/admin/assistance/board'],
                ['Providers to check', stats.providersToCheck, `${PROVIDERS}?status=pending`],
                ['Open complaints', stats.openComplaints, '/admin/assistance/complaints'],
                ['Completed', stats.completed, `${REQUESTS}?status=closed`],
                ['Cancelled', stats.cancelled, `${REQUESTS}?status=cancelled`],
                ['All requests', stats.total, REQUESTS],
              ]}
            />
          )}
        </QueryStates>
        <ReportCard endpoint={adminApi.report} />
      </div>
    </PageContainer>
  )
}
