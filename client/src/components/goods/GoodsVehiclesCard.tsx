import { ChevronRight, Plus, Truck } from 'lucide-react'
import { Link } from 'react-router-dom'
import { VehicleStatusBadge } from '@/components/goods/VehicleStatusBadge'
import { ButtonLink } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { useGoodsCategories } from '@/hooks/useGoods'
import { formatLoad } from '@/lib/goods'
import type { GoodsVehicle } from '@/types/goods'

export function GoodsVehiclesCard({ vehicles }: { vehicles: GoodsVehicle[] }) {
  const categories = useGoodsCategories().data ?? []

  return (
    <Card title="Goods vehicles">
      {vehicles.length === 0 ? (
        <p className="text-sm text-muted">Add the vehicle you carry goods with, then its papers.</p>
      ) : (
        <ul className="divide-y divide-line">
          {vehicles.map((vehicle) => (
            <li key={vehicle.id}>
              <Link
                to={`/driver/goods/vehicles/${vehicle.id}`}
                aria-label={`Open ${vehicle.model}, ${vehicle.registration}`}
                className="flex min-h-20 items-center gap-3 py-2"
              >
                {vehicle.photos[0]?.url ? (
                  <img
                    src={vehicle.photos[0].url}
                    alt=""
                    className="h-14 w-20 shrink-0 rounded-xl object-cover"
                  />
                ) : (
                  <span className="grid h-14 w-20 shrink-0 place-items-center rounded-xl bg-mint text-primary">
                    <Truck className="size-6" aria-hidden />
                  </span>
                )}
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-bold">{vehicle.model}</span>
                  <span className="block text-sm font-semibold">{vehicle.registration}</span>
                  <span className="block truncate text-sm text-muted">
                    {categories.find(({ key }) => key === vehicle.category)?.name ?? vehicle.category},{' '}
                    {formatLoad(vehicle.maxLoadKg)}
                  </span>
                  <span className="mt-1.5 block">
                    <VehicleStatusBadge vehicle={vehicle} />
                  </span>
                </span>
                <ChevronRight className="size-5 shrink-0 text-muted" aria-hidden />
              </Link>
            </li>
          ))}
        </ul>
      )}
      <ButtonLink to="/driver/goods/vehicles/new" variant="secondary" className="mt-3 w-full">
        <Plus className="size-5" aria-hidden />
        Add a goods vehicle
      </ButtonLink>
    </Card>
  )
}
