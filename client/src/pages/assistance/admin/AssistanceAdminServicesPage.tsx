import { z } from 'zod'
import { ActionForm } from '@/components/service/ActionForm'
import { QueryStates } from '@/components/service/QueryStates'
import { SchemaForm } from '@/components/service/SchemaForm'
import { Badge } from '@/components/ui/Badge'
import { Card } from '@/components/ui/Card'
import { PageHeader } from '@/components/ui/PageHeader'
import { useServiceAction, useServiceQuery } from '@/hooks/useService'
import { PageContainer } from '@/layouts/PageContainer'
import { isHeld, VEHICLE_KINDS } from '@/lib/assistance'
import {
  ADMIN_SERVICE_FIELDS,
  adminServiceSchema,
  SETTINGS_FIELDS,
  settingsSchema,
} from '@/lib/assistanceSchemas'
import { formatRupees } from '@/lib/format'
import { requiredText } from '@/lib/serviceSchemas'
import { adminApi } from '@/services/assistance.api'
import { useUiStore } from '@/stores/ui.store'
import type { AdminAssistanceServiceInput } from '@/types/assistance'

/** The switch for a price is only in the form. */
const toInput = ({ hasPrice, pricing, ...rest }: z.output<typeof adminServiceSchema>): AdminAssistanceServiceInput => ({
  ...rest,
  pricing: hasPrice ? (pricing ?? null) : null,
})

export function AssistanceAdminServicesPage() {
  const services = useServiceQuery(adminApi.services)
  const add = useServiceAction(adminApi.addService)
  const update = useServiceAction(adminApi.updateService)
  return (
    <PageContainer>
      <PageHeader title="Assistance settings" backTo="/admin/assistance" />
      <div className="space-y-4">
        <Card
          title="Services and prices"
          action={
            <ActionForm
              label="Add a service"
              title="Add a service"
              confirmLabel="Add service"
              doneMessage="Service added"
              fields={[
                { name: 'key', label: 'Short key', hint: 'Small letters and _. It cannot be changed later.', maxLength: 40 },
                ...ADMIN_SERVICE_FIELDS,
              ]}
              schema={adminServiceSchema.extend({
                key: z
                  .string({ error: 'Enter a key' })
                  .regex(/^[a-z][a-z_]{2,39}$/, 'Use small letters and _')
                  .refine((key) => !isHeld({ key }), 'Fuel delivery is not approved yet'),
              })}
              onSubmit={({ key, ...values }) => add(undefined, { key, ...toInput(values) })}
            />
          }
        >
          <QueryStates query={services}>
            {(items) => (
              <ul className="divide-y divide-line">
                {items.map((service) => {
                  const { key, name, description, vehicleKinds, isActive, pricing } = service
                  return (
                    <li key={key} className="py-4 first:pt-0 last:pb-0">
                      <div className="flex items-start justify-between gap-3">
                        <h3 className="font-bold">{name}</h3>
                        <Badge tone={isActive && !isHeld(service) ? 'green' : 'grey'}>
                          {isHeld(service) ? 'Waiting for legal approval' : isActive ? 'Offered' : 'Hidden'}
                        </Badge>
                      </div>
                      <p className="text-[15px]">{description}</p>
                      <p className="text-sm text-muted">
                        {vehicleKinds.map((kind) => VEHICLE_KINDS[kind]).join(', ')}.{' '}
                        {pricing ? `Call-out ${formatRupees(pricing.callOut)}` : 'Providers send quotes'}
                      </p>
                      {!isHeld(service) && (
                        <ActionForm
                          variant="secondary"
                          className="mt-3"
                          label={`Change ${name.toLowerCase()}`}
                          title={name}
                          confirmLabel="Save changes"
                          doneMessage="Service saved"
                          fields={ADMIN_SERVICE_FIELDS}
                          schema={adminServiceSchema}
                          defaults={{ ...service, hasPrice: pricing !== null }}
                          onSubmit={(values) => update({ key }, toInput(values))}
                        />
                      )}
                    </li>
                  )
                })}
              </ul>
            )}
          </QueryStates>
        </Card>
        <Areas />
        <Settings />
      </div>
    </PageContainer>
  )
}

const areaSchema = z.object({ name: requiredText('Enter a name', 60) })

function Areas() {
  const areas = useServiceQuery(adminApi.areas)
  const add = useServiceAction(adminApi.addArea)
  const update = useServiceAction(adminApi.updateArea)
  return (
    <Card title="Areas">
      <QueryStates query={areas}>
        {(items) =>
          items.length === 0 ? (
            <p className="text-sm text-muted">No areas yet. Nobody can ask for help before one is open.</p>
          ) : (
            <ul className="divide-y divide-line">
              {items.map(({ id, name, isActive, providersReady }) => (
                <li key={id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                  <div>
                    <h3 className="font-semibold">{name}</h3>
                    <p className="text-sm text-muted">
                      {isActive ? 'Open' : 'Closed'}, {providersReady} verified providers
                    </p>
                  </div>
                  <ActionForm
                    variant={isActive ? 'danger' : 'secondary'}
                    label={`${isActive ? 'Close' : 'Open'} ${name}`}
                    title={isActive ? `Close ${name}?` : `Open ${name}?`}
                    body={isActive ? 'Nobody there can ask for help. Open requests continue.' : 'Customers there can ask for help.'}
                    confirmLabel={isActive ? 'Close area' : 'Open area'}
                    doneMessage="Area saved"
                    onSubmit={() => update({ id }, { isActive: !isActive })}
                  />
                </li>
              ))}
            </ul>
          )
        }
      </QueryStates>
      <ActionForm
        variant="secondary"
        className="mt-3 w-full"
        label="Add an area"
        title="Add an area"
        confirmLabel="Add area"
        doneMessage="Area added"
        fields={[{ name: 'name', label: 'Town or district', maxLength: 60 }]}
        schema={areaSchema}
        onSubmit={(values) => add(undefined, values)}
      />
    </Card>
  )
}

function Settings() {
  const query = useServiceQuery(adminApi.settings)
  const update = useServiceAction(adminApi.updateSettings)
  const showToast = useUiStore((state) => state.showToast)
  return (
    <Card title="Rules">
      <QueryStates query={query}>
        {(settings) => (
          <SchemaForm
            fields={SETTINGS_FIELDS}
            schema={settingsSchema}
            defaults={settings}
            submitLabel="Save rules"
            onSubmit={async (values) => {
              await update(undefined, values)
              showToast('Rules saved')
            }}
          />
        )}
      </QueryStates>
    </Card>
  )
}
