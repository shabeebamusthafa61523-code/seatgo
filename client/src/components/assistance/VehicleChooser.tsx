import { Trash2 } from 'lucide-react'
import { ActionForm } from '@/components/service/ActionForm'
import { QueryStates } from '@/components/service/QueryStates'
import { useServiceAction, useServiceQuery } from '@/hooks/useService'
import { VEHICLE_KINDS } from '@/lib/assistance'
import { CUSTOMER_VEHICLE_FIELDS, customerVehicleSchema } from '@/lib/assistanceSchemas'
import { customerApi } from '@/services/assistance.api'
import type { CustomerVehicle } from '@/types/assistance'

interface VehicleChooserProps {
  value?: string
  onChange?: (vehicle: CustomerVehicle) => void
}

/** The customer's saved vehicles. Without onChange it only manages them. */
export function VehicleChooser({ value, onChange }: VehicleChooserProps) {
  const query = useServiceQuery(customerApi.vehicles)
  const add = useServiceAction(customerApi.addVehicle)
  const remove = useServiceAction(customerApi.removeVehicle)

  return (
    <div className="space-y-4">
      <QueryStates query={query}>
        {(vehicles) =>
          vehicles.length === 0 ? (
            <p className="text-sm text-muted">No vehicles saved yet.</p>
          ) : (
            <ul className="space-y-2">
              {vehicles.map((vehicle) => {
                const { id, kind, model, registration, colour } = vehicle
                const text = (
                  <span className="min-w-0 flex-1">
                    <span className="block font-bold wrap-break-word">{model}</span>
                    <span className="block text-sm text-muted">
                      {[registration, VEHICLE_KINDS[kind], colour].filter(Boolean).join(', ')}
                    </span>
                  </span>
                )
                return (
                  <li key={id} className="flex items-center gap-2">
                    {onChange ? (
                      <label className="flex min-h-16 flex-1 cursor-pointer items-center gap-3 rounded-xl border border-line px-4 py-2 has-checked:border-primary has-checked:bg-mint">
                        <input
                          type="radio"
                          name="vehicle"
                          checked={value === id}
                          onChange={() => onChange(vehicle)}
                          className="size-5 accent-primary"
                        />
                        {text}
                      </label>
                    ) : (
                      <>
                        {text}
                        <ActionForm
                          variant="danger"
                          label={<Trash2 className="size-5" aria-label={`Remove ${model}`} />}
                          title={`Remove ${model}?`}
                          confirmLabel="Remove"
                          doneMessage="Vehicle removed"
                          onSubmit={() => remove({ id })}
                        />
                      </>
                    )}
                  </li>
                )
              })}
            </ul>
          )
        }
      </QueryStates>
      <ActionForm
        variant="secondary"
        className="w-full"
        label="Add a vehicle"
        title="Add a vehicle"
        confirmLabel="Save vehicle"
        doneMessage="Vehicle saved"
        fields={CUSTOMER_VEHICLE_FIELDS}
        schema={customerVehicleSchema}
        onSubmit={async (values) => {
          const vehicle = await add(undefined, values)
          onChange?.(vehicle)
        }}
      />
    </div>
  )
}
