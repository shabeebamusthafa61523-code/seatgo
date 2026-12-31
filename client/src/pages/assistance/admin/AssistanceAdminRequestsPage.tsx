import { AdminList, AdminRow } from '@/components/admin/AdminList'
import { SearchField } from '@/components/admin/SearchField'
import { AssistanceBadge } from '@/components/assistance/AssistanceBadge'
import { FilterSelect } from '@/components/service/FilterSelect'
import { PageHeader } from '@/components/ui/PageHeader'
import { useListParams } from '@/hooks/useAdmin'
import { useServiceQuery } from '@/hooks/useService'
import { PageContainer } from '@/layouts/PageContainer'
import { ASSISTANCE_LABELS } from '@/lib/assistance'
import { formatDateTime } from '@/lib/goods'
import { adminApi } from '@/services/assistance.api'

const STATUSES = [
  { value: '', label: 'All' },
  ...Object.entries(ASSISTANCE_LABELS).map(([value, label]) => ({ value, label })),
]

export function AssistanceAdminRequestsPage() {
  const params = useListParams()
  const status = params.get('status')
  const search = params.get('search')
  const query = useServiceQuery(adminApi.requests, undefined, { page: params.page, status, search })
  return (
    <PageContainer>
      <PageHeader title="Assistance requests" backTo="/admin/assistance" />
      <div className="mb-4">
        <SearchField key={search} label="Code or customer" placeholder="For example, SAABC234" value={search} onSearch={(value) => params.set({ search: value })} />
      </div>
      <FilterSelect label="Status" options={STATUSES} value={status} onChange={(value) => params.set({ status: value })} />
      <AdminList query={query} empty="No requests match." onPage={(page) => params.set({ page: String(page) })}>
        {({ id, serviceName, area, customerName, helperName, createdAt, status: requestStatus }) => (
          <AdminRow
            to={`/admin/assistance/requests/${id}`}
            title={`${serviceName}, ${area}`}
            body={`${id}, ${customerName}${helperName ? `, with ${helperName}` : ''}, ${formatDateTime(createdAt)}`}
            badge={<AssistanceBadge status={requestStatus} />}
          />
        )}
      </AdminList>
    </PageContainer>
  )
}
