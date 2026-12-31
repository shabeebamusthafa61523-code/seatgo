import { AdminList, AdminRow } from '@/components/admin/AdminList'
import { AssistanceBadge } from '@/components/assistance/AssistanceBadge'
import { PageHeader } from '@/components/ui/PageHeader'
import { SegmentedControl } from '@/components/ui/SegmentedControl'
import { useListParams } from '@/hooks/useAdmin'
import { useServiceQuery } from '@/hooks/useService'
import { PageContainer } from '@/layouts/PageContainer'
import { formatDateTime } from '@/lib/goods'
import { providerApi } from '@/services/assistance.api'

const TABS = [
  { value: 'active', label: 'Active' },
  { value: 'finished', label: 'Finished' },
]

export function ProviderJobsPage() {
  const params = useListParams()
  const status = params.get('status') ?? 'active'
  const query = useServiceQuery(providerApi.jobs, undefined, { page: params.page, status })
  return (
    <PageContainer>
      <PageHeader title="Jobs" backTo="/assistance/provider" />
      <div className="mb-4">
        <SegmentedControl label="Jobs" options={TABS} value={status} onChange={(value) => params.set({ status: value })} />
      </div>
      <AdminList query={query} empty="No jobs here yet." onPage={(page) => params.set({ page: String(page) })}>
        {({ id, service, location, status: jobStatus, createdAt }) => (
          <AdminRow
            to={`/assistance/provider/jobs/${id}`}
            title={service.name}
            body={[location.area, formatDateTime(createdAt)].filter(Boolean).join(', ')}
            badge={<AssistanceBadge status={jobStatus} />}
          />
        )}
      </AdminList>
    </PageContainer>
  )
}
