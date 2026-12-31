import { z } from 'zod'
import { ActionForm } from '@/components/service/ActionForm'
import { Notice } from '@/components/service/Notice'
import { QueryStates } from '@/components/service/QueryStates'
import { SchemaForm, type FormField } from '@/components/service/SchemaForm'
import { Badge } from '@/components/ui/Badge'
import { Card } from '@/components/ui/Card'
import { PageHeader } from '@/components/ui/PageHeader'
import { useServiceAction, useServiceQuery } from '@/hooks/useService'
import { PageContainer } from '@/layouts/PageContainer'
import {
  CATEGORY_FIELDS,
  categorySchema,
  RENTAL_SETTINGS_FIELDS,
  rentalSettingsSchema,
  requirementSchema,
} from '@/lib/rentalSchemas'
import { rentalAdminApi } from '@/services/rental.api'
import { useUiStore } from '@/stores/ui.store'
import type { RentalSettings } from '@/types/rental'

const key = z.string({ error: 'Enter a key' }).regex(/^[a-z][a-z_]{1,39}$/, 'Use small letters and _')
const KEY_FIELD: FormField = {
  name: 'key',
  label: 'Short key',
  hint: 'Small letters and _. It cannot be changed later.',
  maxLength: 40,
}
const REQUIREMENT_FIELDS: FormField[] = [
  { name: 'kind', label: 'Short key', hint: 'Small letters and _', maxLength: 40 },
  { name: 'label', label: 'Name for customers', maxLength: 60 },
  { name: 'description', label: 'Why it is needed (optional)', maxLength: 200 },
  { name: 'isRequired', label: 'Required', type: 'switch' },
  { name: 'needsExpiry', label: 'Ask when it ends', type: 'switch' },
]

export function RentalAdminSettingsPage() {
  const settings = useServiceQuery(rentalAdminApi.settings)
  return (
    <PageContainer>
      <PageHeader title="Rental settings" backTo="/admin/rentals" />
      <div className="space-y-4">
        <QueryStates query={settings}>
          {(data) => (
            <>
              <SelfDriveCard settings={data} />
              <Categories />
              <Rules settings={data} />
            </>
          )}
        </QueryStates>
      </div>
    </PageContainer>
  )
}

function Categories() {
  const query = useServiceQuery(rentalAdminApi.categories)
  const add = useServiceAction(rentalAdminApi.addCategory)
  const update = useServiceAction(rentalAdminApi.updateCategory)
  return (
    <Card
      title="Categories"
      action={
        <ActionForm
          label="Add a category"
          title="Add a category"
          confirmLabel="Add category"
          doneMessage="Category added"
          fields={[KEY_FIELD, ...CATEGORY_FIELDS]}
          schema={categorySchema.extend({ key })}
          onSubmit={(values) => add(undefined, values)}
        />
      }
    >
      <QueryStates query={query}>
        {(items) => (
          <ul className="divide-y divide-line">
            {items.map((category) => (
              <li key={category.key} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <div className="min-w-0">
                  <h3 className="font-bold">{category.name}</h3>
                  <p className="text-sm text-muted">
                    {category.description}, {category.seats} seats
                  </p>
                  <Badge tone={category.isActive ? 'green' : 'grey'}>{category.isActive ? 'Shown' : 'Hidden'}</Badge>
                </div>
                <ActionForm
                  variant="secondary"
                  label={`Change ${category.name}`}
                  title={category.name}
                  confirmLabel="Save changes"
                  doneMessage="Category saved"
                  fields={CATEGORY_FIELDS}
                  schema={categorySchema}
                  defaults={category}
                  onSubmit={(values) => update({ key: category.key }, values)}
                />
              </li>
            ))}
          </ul>
        )}
      </QueryStates>
    </Card>
  )
}

function SelfDriveCard({ settings }: { settings: RentalSettings }) {
  const update = useServiceAction(rentalAdminApi.updateSettings)
  const enabled = Boolean(settings.selfDriveEnabled)
  return (
    <Card title="Self-drive rentals">
      <Notice tone={enabled ? 'warning' : 'info'}>
        {enabled
          ? 'Self-drive is ON. Verified customers with approved documents can book vehicles listed without a chauffeur. Ensure operators hold valid Rent-a-Cab licences and insurance.'
          : 'Self-drive is OFF. Only chauffeur-driven rentals are allowed until you enable it.'}
      </Notice>
      <ActionForm
        className="mt-3 w-full"
        variant={enabled ? 'secondary' : 'primary'}
        label={enabled ? 'Disable self-drive' : 'Enable self-drive'}
        title={enabled ? 'Disable self-drive rentals?' : 'Enable self-drive rentals?'}
        body={
          enabled
            ? 'New self-drive listings and bookings will be blocked.'
            : 'Operators will be able to list commercial vehicles without a chauffeur. Customers must be verified to book self-drive.'
        }
        confirmLabel={enabled ? 'Disable' : 'Enable'}
        doneMessage={enabled ? 'Self-drive disabled' : 'Self-drive enabled'}
        onSubmit={() => update(undefined, { ...settings, selfDriveEnabled: !enabled })}
      />
    </Card>
  )
}

function Rules({ settings }: { settings: RentalSettings }) {
  const update = useServiceAction(rentalAdminApi.updateSettings)
  const showToast = useUiStore((state) => state.showToast)
  const { renterDocuments } = settings
  return (
    <>
      <Card title="Documents asked from customers">
        <p className="mb-3 text-sm text-muted">Ask only for what the law or the operator’s licence needs.</p>
        {renterDocuments.length === 0 && <p className="text-sm">None.</p>}
        <ul className="divide-y divide-line">
          {renterDocuments.map(({ kind, label, isRequired }) => (
            <li key={kind} className="flex items-center justify-between gap-3 py-2">
              <p>
                {label} <span className="text-sm text-muted">({isRequired ? 'required' : 'optional'})</span>
              </p>
              <ActionForm
                variant="danger"
                label={`Remove ${label}`}
                title={`Stop asking for ${label}?`}
                confirmLabel="Remove"
                doneMessage="Removed"
                onSubmit={() =>
                  update(undefined, { ...settings, renterDocuments: renterDocuments.filter((item) => item.kind !== kind) })
                }
              />
            </li>
          ))}
        </ul>
        <ActionForm
          variant="secondary"
          className="mt-3 w-full"
          label="Add a document"
          title="Add a document"
          confirmLabel="Add"
          doneMessage="Document added"
          fields={REQUIREMENT_FIELDS}
          schema={requirementSchema.refine(({ kind }) => !renterDocuments.some((item) => item.kind === kind), {
            path: ['kind'],
            message: 'This key is in use',
          })}
          onSubmit={(values) => update(undefined, { ...settings, renterDocuments: [...renterDocuments, values] })}
        />
      </Card>
      <Card title="Terms and rules">
        <SchemaForm
          fields={RENTAL_SETTINGS_FIELDS}
          schema={rentalSettingsSchema}
          defaults={settings}
          submitLabel="Save rules"
          onSubmit={async (values) => {
            await update(undefined, { ...values, renterDocuments })
            showToast('Rules saved')
          }}
        />
      </Card>
    </>
  )
}
