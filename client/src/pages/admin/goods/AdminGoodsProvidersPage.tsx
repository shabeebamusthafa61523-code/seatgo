import { AdminList, AdminRow } from '@/components/admin/AdminList'
import { VerificationBadge } from '@/components/driver/VerificationBadge'
import { Badge } from '@/components/ui/Badge'
import { PageHeader } from '@/components/ui/PageHeader'
import { SelectField } from '@/components/ui/SelectField'
import { useListParams } from '@/hooks/useAdmin'
import { useAdminGoodsProviders } from '@/hooks/useAdminGoods'
import { PageContainer } from '@/layouts/PageContainer'
import { describeAreas } from '@/lib/goods'
import type { GoodsProvidersQuery } from '@/types/adminGoods'

const FILTERS: { value: string; label: string; query: Omit<GoodsProvidersQuery, 'page'> }[] = [
  { value: 'pending', label: 'To check', query: { status: 'pending' } },
  { value: 'verified', label: 'Verified', query: { status: 'verified', suspended: 'false' } },
  { value: 'suspended', label: 'Suspended', query: { suspended: 'true' } },
  { value: 'rejected', label: 'Not approved', query: { status: 'rejected' } },
  { value: 'unverified', label: 'Not sent for checking', query: { status: 'unverified' } },
  { value: 'all', label: 'Everyone', query: {} },
]

export function AdminGoodsProvidersPage() {
  const params = useListParams()
  const filter = FILTERS.find(({ value }) => value === params.get('show')) ?? FILTERS[0]!
  const query = useAdminGoodsProviders({ page: params.page, ...filter.query })

  return (
    <PageContainer wide>
      <PageHeader title="Goods providers" description="Longest wait first" backTo="/admin/goods" />
      <div className="mb-4 max-w-sm">
        <SelectField
          label="Show"
          options={FILTERS}
          value={filter.value}
          onChange={(event) => params.set({ show: event.target.value })}
        />
      </div>
      <AdminList
        query={query}
        empty="No goods providers are in this state."
        onPage={(page) => params.set({ page: String(page) })}
      >
        {(provider) => (
          <AdminRow
            to={`/admin/goods/providers/${provider.id}`}
            title={provider.name}
            body={describeAreas(provider) || 'No operating area chosen'}
            badge={
              provider.isSuspended ? (
                <Badge tone="red">Suspended</Badge>
              ) : (
                <VerificationBadge status={provider.verificationStatus} />
              )
            }
          />
        )}
      </AdminList>
    </PageContainer>
  )
}
