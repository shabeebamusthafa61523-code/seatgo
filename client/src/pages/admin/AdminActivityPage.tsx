import { AdminList, AdminRow } from '@/components/admin/AdminList'
import { PageHeader } from '@/components/ui/PageHeader'
import { useAudit, useListParams } from '@/hooks/useAdmin'
import { PageContainer } from '@/layouts/PageContainer'
import { formatTimeAgo } from '@/lib/date'
import type { AuditEntry } from '@/types/admin'

const ACTIONS: Record<AuditEntry['action'], { label: string; path: string }> = {
  'driver.verified': { label: 'Verified a driver', path: 'drivers' },
  'driver.rejected': { label: 'Refused a driver', path: 'drivers' },
  'document.approved': { label: 'Approved a document', path: 'drivers' },
  'document.rejected': { label: 'Rejected a document', path: 'drivers' },
  'document.accessed': { label: 'Viewed a document', path: 'drivers' },
  'document.deleted': { label: 'Deleted an expired document', path: 'drivers' },
  'user.suspended': { label: 'Suspended an account', path: 'users' },
  'user.reactivated': { label: 'Reactivated an account', path: 'users' },
  'ride.cancelled': { label: 'Cancelled a ride', path: 'rides' },
  'platform_settings.updated': { label: 'Updated platform settings', path: 'settings' },
}

export function AdminActivityPage() {
  const params = useListParams()
  const query = useAudit({ page: params.page })

  return (
    <PageContainer wide>
      <PageHeader
        title="Admin activity"
        description="What admins did, newest first"
        backTo="/admin"
      />
      <AdminList
        query={query}
        empty="Decisions made by admins will appear here."
        onPage={(page) => params.set({ page: String(page) })}
      >
        {({ action, summary, reason, adminName, targetId, createdAt }) => {
          const meta = ACTIONS[action]
          const to =
            action === 'platform_settings.updated'
              ? '/admin/settings'
              : meta
                ? `/admin/${meta.path}/${targetId}`
                : '/admin'
          const label = meta ? meta.label : action.replace(/[._]/g, ' ')
          return (
            <AdminRow
              to={to}
              title={`${label}: ${summary}`}
              body={`${adminName}, ${formatTimeAgo(createdAt)}${reason ? `. ${reason}` : ''}`}
            />
          )
        }}
      </AdminList>
    </PageContainer>
  )
}
