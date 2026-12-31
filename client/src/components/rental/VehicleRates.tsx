import { ActionForm } from '@/components/service/ActionForm'
import { QueryStates } from '@/components/service/QueryStates'
import { DetailList } from '@/components/ui/DetailList'
import { useServiceAction, useServiceQuery } from '@/hooks/useService'
import { formatRupees } from '@/lib/format'
import { PACKAGE_FIELDS, packageSchema, RATES_FIELDS, ratesSchema } from '@/lib/rentalSchemas'
import { operatorApi } from '@/services/rental.api'
import type { RentalRates } from '@/types/rental'

/** Rates and packages of one vehicle. Every number comes from the operator. */
export function VehicleRates({ vehicleId }: { vehicleId: string }) {
  const id = vehicleId
  const query = useServiceQuery(operatorApi.rates, { id })
  const save = useServiceAction(operatorApi.setRates)
  return (
    <QueryStates query={{ ...query, data: query.data === undefined ? undefined : { rates: query.data } }}>
      {({ rates }) => (
        <div className="space-y-4">
          {rates ? <RateList rates={rates} /> : <p className="text-sm text-muted">No prices yet.</p>}
          <ActionForm
            variant="secondary"
            className="w-full"
            label={rates ? 'Change rates' : 'Set rates'}
            title="Rates"
            body="Bookings that are agreed keep their price."
            confirmLabel="Save rates"
            doneMessage="Rates saved"
            fields={RATES_FIELDS}
            schema={ratesSchema}
            defaults={rates ?? {}}
            onSubmit={(values) => save({ id }, { ...values, packages: rates?.packages ?? [] })}
          />
          {rates && (
            <div>
              <h3 className="font-bold">Packages</h3>
              {rates.packages.map((item, index) => (
                <div key={index} className="flex items-center justify-between gap-3 py-2">
                  <p>
                    <span className="font-semibold">{item.name}</span>
                    <span className="block text-sm text-muted">
                      {item.hours} hours, {item.km} km, {formatRupees(item.price)}
                    </span>
                  </p>
                  <ActionForm
                    variant="danger"
                    label={`Remove ${item.name}`}
                    title={`Remove ${item.name}?`}
                    confirmLabel="Remove"
                    doneMessage="Package removed"
                    onSubmit={() => save({ id }, { ...rates, packages: rates.packages.filter((_, place) => place !== index) })}
                  />
                </div>
              ))}
              <ActionForm
                variant="secondary"
                className="mt-2 w-full"
                label="Add a package"
                title="Add a package"
                confirmLabel="Add package"
                doneMessage="Package added"
                fields={PACKAGE_FIELDS}
                schema={packageSchema}
                onSubmit={(values) => save({ id }, { ...rates, packages: [...rates.packages, values] })}
              />
            </div>
          )}
        </div>
      )}
    </QueryStates>
  )
}

export function RateList({ rates }: { rates: RentalRates }) {
  const { hourly, daily, weekly, chauffeurPerDay, includedKmPerDay, extraKm, extraHour, deposit } = rates
  const optional: [string, number | undefined][] = [
    ['An hour', hourly],
    ['A day', daily],
    ['A week', weekly],
  ]
  return (
    <DetailList
      items={[
        ...optional.flatMap(([label, value]) => (value === undefined ? [] : [[label, formatRupees(value)] as [string, string]])),
        ['Chauffeur a day', formatRupees(chauffeurPerDay)],
        ['Included a day', `${includedKmPerDay} km`],
        ['Each further km', formatRupees(extraKm)],
        ['Each further hour', formatRupees(extraHour)],
        ['Deposit', formatRupees(deposit)],
      ]}
    />
  )
}
