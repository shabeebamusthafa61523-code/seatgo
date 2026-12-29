import { AdminList, AdminRow } from '@/components/admin/AdminList'
import { VerificationBadge } from '@/components/driver/VerificationBadge'
import { PageHeader } from '@/components/ui/PageHeader'
import { SegmentedControl } from '@/components/ui/SegmentedControl'
import { useAdminDrivers, useListParams } from '@/hooks/useAdmin'
import { PageContainer } from '@/layouts/PageContainer'
import type { VerificationStatus } from '@/types/driver'

const TABS: { value: VerificationStatus; label: string }[] = [
  { value: 'pending', label: 'To check' },
  { value: 'verified', label: 'Verified' },
  { value: 'rejected', label: 'Rejected' },
  { value: 'unverified', label: 'Not sent' },
]

export function AdminDriversPage() {
  const params = useListParams()
  const status = TABS.find(({ value }) => value === params.get('status'))?.value ?? 'pending'
  const query = useAdminDrivers({ page: params.page, status })

  return (
    <PageContainer wide>
      <PageHeader title="Driver verification" description="Longest wait first" />
      <div className="mb-4 max-w-xl">
        <SegmentedControl
          label="Filter drivers"
          options={TABS}
          value={status}
          onChange={(next) => params.set({ status: next })}
        />
      </div>
      <AdminList
        query={query}
        empty="No drivers are in this state."
        onPage={(page) => params.set({ page: String(page) })}
      >
        {(driver) => (
          <AdminRow
            to={`/admin/drivers/${driver.id}`}
            title={driver.name}
            body={driver.licence ? `Licence ${driver.licence.number}` : 'No licence added'}
            badge={<VerificationBadge status={driver.verificationStatus} />}
          />
        )}
      </AdminList>
    </PageContainer>
  )
}
