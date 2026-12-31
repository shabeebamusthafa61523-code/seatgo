import { Plus, Truck } from 'lucide-react'
import { AdminRow } from '@/components/admin/AdminList'
import { Badge } from '@/components/ui/Badge'
import { ButtonLink } from '@/components/ui/Button'
import { PageHeader } from '@/components/ui/PageHeader'
import { SkeletonList } from '@/components/ui/Skeleton'
import { ErrorState, StateMessage } from '@/components/ui/StateMessage'
import { useAdminGoodsCategories } from '@/hooks/useAdminGoods'
import { PageContainer } from '@/layouts/PageContainer'
import { formatRupees } from '@/lib/format'
import { formatLoad } from '@/lib/goods'
import type { AdminGoodsCategory } from '@/types/adminGoods'

function describe({ maxLoadKg, pricing }: AdminGoodsCategory): string {
  const load = maxLoadKg === undefined ? 'No load limit' : `Up to ${formatLoad(maxLoadKg)}`
  return pricing
    ? `${load}, ${formatRupees(pricing.baseFare)} for the first ${pricing.includedKm} km, then ${formatRupees(pricing.perKm)} per km`
    : `${load}, no price set`
}

function CategoryBadge({ category: { isActive, pricing } }: { category: AdminGoodsCategory }) {
  if (!isActive) return <Badge tone="grey">Hidden</Badge>
  return pricing ? <Badge tone="green">Set price</Badge> : <Badge tone="amber">Quotes only</Badge>
}

export function AdminGoodsCategoriesPage() {
  const { data, error, refetch } = useAdminGoodsCategories()

  return (
    <PageContainer wide>
      <PageHeader
        title="Vehicle types and prices"
        description="Without a price, customers have to ask for quotes"
        backTo="/admin/goods"
      />
      {error ? (
        <ErrorState error={error} onRetry={refetch} />
      ) : !data ? (
        <SkeletonList count={4} itemClassName="h-20" />
      ) : data.length === 0 ? (
        <StateMessage
          icon={Truck}
          title="No vehicle types yet"
          body="Customers can book goods transport once there is at least one."
        />
      ) : (
        <ul className="divide-y divide-line rounded-card bg-white px-4 shadow-card sm:px-5">
          {data.map((category) => (
            <li key={category.key}>
              <AdminRow
                to={`/admin/goods/categories/${category.key}`}
                title={category.name}
                body={describe(category)}
                badge={<CategoryBadge category={category} />}
              />
            </li>
          ))}
        </ul>
      )}
      <ButtonLink to="/admin/goods/categories/new" className="mt-4 w-full sm:w-auto">
        <Plus className="size-5" aria-hidden />
        Add a vehicle type
      </ButtonLink>
    </PageContainer>
  )
}
