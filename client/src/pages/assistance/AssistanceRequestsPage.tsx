import { AdminList, AdminRow } from '@/components/admin/AdminList'
import { AssistanceBadge } from '@/components/assistance/AssistanceBadge'
import { PageHeader } from '@/components/ui/PageHeader'
import { useListParams } from '@/hooks/useAdmin'
import { useServiceQuery } from '@/hooks/useService'
import { PageContainer } from '@/layouts/PageContainer'
import { formatDateTime } from '@/lib/goods'
import { customerApi } from '@/services/assistance.api'

export function AssistanceRequestsPage() {
  const params = useListParams()
  const query = useServiceQuery(customerApi.requests, undefined, { page: params.page })
  return (
    <PageContainer>
      <PageHeader title="My assistance requests" backTo="/assistance" />
      <AdminList
        query={query}
        empty="You have not asked for help yet."
        onPage={(page) => params.set({ page: String(page) })}
      >
        {({ id, service, vehicle, status, createdAt }) => (
          <AdminRow
            to={`/assistance/requests/${id}`}
            title={service.name}
            body={`${vehicle.model}, ${formatDateTime(createdAt)}`}
            badge={<AssistanceBadge status={status} />}
          />
        )}
      </AdminList>
    </PageContainer>
  )
}
