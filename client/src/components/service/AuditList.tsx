import { AdminList } from '@/components/admin/AdminList'
import { useListParams } from '@/hooks/useAdmin'
import { useServiceQuery } from '@/hooks/useService'
import { formatDateTime } from '@/lib/goods'
import type { Endpoint } from '@/services/contract'
import type { Page } from '@/types/admin'
import type { AuditRecord, PageRequest } from '@/types/service'

export function AuditList({ endpoint }: { endpoint: Endpoint<Page<AuditRecord>, PageRequest> }) {
  const params = useListParams()
  const query = useServiceQuery(endpoint, undefined, { page: params.page })
  return (
    <AdminList query={query} empty="Nothing has been recorded." onPage={(page) => params.set({ page: String(page) })}>
      {({ adminName, action, subject, reason, createdAt }) => (
        <div className="py-3">
          <p className="font-semibold wrap-anywhere">
            {action}: {subject}
          </p>
          <p className="text-sm text-muted">
            {adminName}, {formatDateTime(createdAt)}
          </p>
          {reason && <p className="text-sm wrap-break-word">{reason}</p>}
        </div>
      )}
    </AdminList>
  )
}
