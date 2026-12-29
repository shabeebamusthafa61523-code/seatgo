import { ChevronRight, Plus } from 'lucide-react'
import { Link } from 'react-router-dom'
import { VehiclePhoto } from '@/components/driver/VehiclePhoto'
import { Badge } from '@/components/ui/Badge'
import { ButtonLink } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import type { DriverVehicle } from '@/types/driver'

export function VehiclesCard({ vehicles }: { vehicles: DriverVehicle[] }) {
  return (
    <Card title="Vehicles">
      {vehicles.length === 0 ? (
        <p className="text-sm text-muted">Add a vehicle to start posting rides.</p>
      ) : (
        <ul className="divide-y divide-line">
          {vehicles.map((vehicle) => (
            <li key={vehicle.id}>
              <Link
                to={`/driver/vehicles/${vehicle.id}`}
                aria-label={`Edit ${vehicle.model}, ${vehicle.registration}`}
                className="flex min-h-20 items-center gap-3 py-2"
              >
                <VehiclePhoto vehicle={vehicle} className="h-14 w-20" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-bold">{vehicle.model}</span>
                  <span className="block text-sm font-semibold">{vehicle.registration}</span>
                  <span className="block truncate text-sm text-muted">
                    {vehicle.colour} {vehicle.type}, {vehicle.capacity} seats
                  </span>
                </span>
                <Badge tone={vehicle.isApproved ? 'green' : 'amber'}>
                  {vehicle.isApproved ? 'Approved' : 'Not approved'}
                </Badge>
                <ChevronRight className="size-5 shrink-0 text-muted" aria-hidden />
              </Link>
            </li>
          ))}
        </ul>
      )}
      <ButtonLink to="/driver/vehicles/new" variant="secondary" className="mt-3 w-full">
        <Plus className="size-5" aria-hidden />
        Add a vehicle
      </ButtonLink>
    </Card>
  )
}
