import { AdminComplaints } from '@/components/service/AdminComplaints'
import { AuditList } from '@/components/service/AuditList'
import { PagedTable } from '@/components/service/PagedTable'
import { PageHeader } from '@/components/ui/PageHeader'
import { useListParams } from '@/hooks/useAdmin'
import { useServiceQuery } from '@/hooks/useService'
import { PageContainer } from '@/layouts/PageContainer'
import { COMPLAINT_TOPICS } from '@/lib/assistance'
import { formatRupees } from '@/lib/format'
import { formatDateTime } from '@/lib/goods'
import { adminApi } from '@/services/assistance.api'

const BACK = '/admin/assistance'
const REFUNDS = { requested: 'Asked for', approved: 'Approved', paid: 'Paid back', rejected: 'Rejected' }

export const AssistanceAdminComplaintsPage = () => (
  <PageContainer>
    <PageHeader title="Assistance complaints" backTo={BACK} />
    <AdminComplaints
      list={adminApi.complaints}
      update={adminApi.updateComplaint}
      categories={COMPLAINT_TOPICS}
      bookingPath="/admin/assistance/requests"
    />
  </PageContainer>
)

export function AssistanceAdminRefundsPage() {
  const params = useListParams()
  const query = useServiceQuery(adminApi.refunds, undefined, { page: params.page })
  return (
    <PageContainer>
      <PageHeader title="Refund records" description="Money is not moved from this page" backTo={BACK} />
      <PagedTable
        query={query}
        caption="Refund records"
        empty="No refunds."
        onPage={(page) => params.set({ page: String(page) })}
        columns={[
          { label: 'Request', render: ({ requestId }) => requestId },
          { label: 'Customer', render: ({ customerName }) => customerName },
          { label: 'Reason', render: ({ reason }) => reason },
          { label: 'State', render: ({ status }) => REFUNDS[status] },
          { label: 'Date', render: ({ createdAt }) => formatDateTime(createdAt) },
          { label: 'Amount', isNumber: true, render: ({ amount }) => formatRupees(amount) },
        ]}
      />
    </PageContainer>
  )
}

export const AssistanceAdminActivityPage = () => (
  <PageContainer>
    <PageHeader title="Assistance activity" backTo={BACK} />
    <AuditList endpoint={adminApi.audit} />
  </PageContainer>
)
