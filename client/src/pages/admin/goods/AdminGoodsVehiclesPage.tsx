import { AdminList, AdminRow } from '@/components/admin/AdminList'
import { VehicleStatusBadge } from '@/components/goods/VehicleStatusBadge'
import { PageHeader } from '@/components/ui/PageHeader'
import { SelectField } from '@/components/ui/SelectField'
import { useListParams } from '@/hooks/useAdmin'
import { useAdminGoodsCategories, useAdminGoodsVehicles } from '@/hooks/useAdminGoods'
import { PageContainer } from '@/layouts/PageContainer'
import { formatLoad } from '@/lib/goods'

const STATUSES = [
  { value: 'pending', label: 'Not approved yet' },
  { value: 'approved', label: 'Approved' },
  { value: 'rejected', label: 'Rejected' },
  { value: 'all', label: 'Any status' },
]

export function AdminGoodsVehiclesPage() {
  const params = useListParams()
  const status = STATUSES.find(({ value }) => value === params.get('status'))?.value ?? 'pending'
  const category = params.get('category')
  const categories = useAdminGoodsCategories().data ?? []
  const query = useAdminGoodsVehicles({
    page: params.page,
    status: status === 'all' ? undefined : status,
    category,
  })

  return (
    <PageContainer wide>
      <PageHeader title="Goods vehicles" description="Oldest first" backTo="/admin/goods" />
      <div className="mb-4 grid gap-3 sm:grid-cols-2">
        <SelectField
          label="Status"
          options={STATUSES}
          value={status}
          onChange={(event) => params.set({ status: event.target.value })}
        />
        <SelectField
          label="Vehicle type"
          options={[
            { value: '', label: 'Any type' },
            ...categories.map(({ key, name }) => ({ value: key, label: name })),
          ]}
          value={category ?? ''}
          onChange={(event) => params.set({ category: event.target.value })}
        />
      </div>
      <AdminList
        query={query}
        empty="No goods vehicles match these filters."
        onPage={(page) => params.set({ page: String(page) })}
      >
        {(vehicle) => (
          // Decided on the owner's page, next to the papers it depends on.
          <AdminRow
            to={`/admin/goods/providers/${vehicle.driver.id}`}
            title={`${vehicle.registration}, ${vehicle.model}`}
            body={`${vehicle.driver.name}, ${
              categories.find(({ key }) => key === vehicle.category)?.name ?? vehicle.category
            }, ${formatLoad(vehicle.maxLoadKg)}`}
            badge={<VehicleStatusBadge vehicle={vehicle} />}
          />
        )}
      </AdminList>
    </PageContainer>
  )
}
