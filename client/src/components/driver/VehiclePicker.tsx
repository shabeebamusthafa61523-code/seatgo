import { Plus } from 'lucide-react'
import { VehiclePhoto } from '@/components/driver/VehiclePhoto'
import { ButtonLink } from '@/components/ui/Button'
import { FieldMessage } from '@/components/ui/FieldMessage'
import type { DriverVehicle } from '@/types/driver'

interface VehiclePickerProps {
  vehicles: DriverVehicle[]
  value?: string
  error?: string
  onChange: (id: string) => void
}

export function VehiclePicker({ vehicles, value, error, onChange }: VehiclePickerProps) {
  return (
    <fieldset>
      <legend className="sr-only">Vehicle</legend>
      <div className="space-y-2">
        {vehicles.map((vehicle) => (
          <label
            key={vehicle.id}
            className="flex min-h-16 cursor-pointer items-center gap-3 rounded-xl border border-line px-3 py-2 transition hover:border-primary has-checked:border-primary has-checked:bg-mint"
          >
            <VehiclePhoto vehicle={vehicle} className="h-12 w-16" />
            <span className="min-w-0 flex-1">
              <span className="block truncate font-bold">{vehicle.model}</span>
              <span className="block text-sm text-muted">
                {vehicle.registration}
                {!vehicle.isApproved && ', not approved yet'}
              </span>
            </span>
            <input
              type="radio"
              name="vehicle"
              checked={vehicle.id === value}
              onChange={() => onChange(vehicle.id)}
              className="size-5 shrink-0 accent-primary"
            />
          </label>
        ))}
      </div>
      <FieldMessage error={error} />
      <ButtonLink
        to="/driver/vehicles/new"
        state={{ returnTo: '/driver/post' }}
        variant="secondary"
        className="mt-3 w-full"
      >
        <Plus className="size-5" aria-hidden />
        Add a vehicle
      </ButtonLink>
    </fieldset>
  )
}
