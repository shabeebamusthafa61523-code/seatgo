import { useState, type FormEvent } from 'react'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { DetailList } from '@/components/ui/DetailList'
import { SelectField } from '@/components/ui/SelectField'
import { Sheet } from '@/components/ui/Sheet'
import { TextField } from '@/components/ui/TextField'
import { useUpdateDriverProfile } from '@/hooks/useDriver'
import { formatDay, today } from '@/lib/date'
import { useUiStore } from '@/stores/ui.store'
import type { DrivingLicence } from '@/types/driver'

const CLASSES = ['LMV', 'LMV transport', 'HMV'].map((value) => ({ value, label: value }))

export function LicenceCard({ licence }: { licence: DrivingLicence | null }) {
  const [isEditing, setIsEditing] = useState(false)
  const showToast = useUiStore((state) => state.showToast)
  const { mutate, isPending, error } = useUpdateDriverProfile()

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const next: DrivingLicence = {
      number: String(form.get('number')).trim().toUpperCase(),
      vehicleClass: String(form.get('vehicleClass')),
      expiresOn: String(form.get('expiresOn')),
    }
    mutate(
      { licence: next },
      {
        onSuccess: () => {
          setIsEditing(false)
          showToast('Licence details saved')
        },
      },
    )
  }

  return (
    <Card
      title="Driving licence"
      action={
        <button
          type="button"
          aria-label={licence ? 'Edit driving licence' : 'Add driving licence'}
          onClick={() => setIsEditing(true)}
          className="-my-2 min-h-11 px-2 text-sm font-bold text-primary-dark hover:underline"
        >
          {licence ? 'Edit' : 'Add'}
        </button>
      }
    >
      {licence ? (
        <DetailList
          items={[
            ['Number', licence.number],
            ['Vehicle class', licence.vehicleClass],
            [
              licence.expiresOn < today() ? 'Expired' : 'Valid until',
              `${formatDay(licence.expiresOn)} ${licence.expiresOn.slice(0, 4)}`,
            ],
          ]}
        />
      ) : (
        <p className="text-sm text-muted">Add your licence details to complete your profile.</p>
      )}
      <Sheet open={isEditing} onClose={() => setIsEditing(false)} title="Driving licence">
        <form onSubmit={save} className="space-y-4">
          <TextField
            label="Licence number"
            name="number"
            defaultValue={licence?.number}
            required
            pattern="[A-Za-z]{2}[0-9]{2}[ ]?[0-9]{11}"
            title="Two letters, two digits, then 11 digits"
            hint="For example, KL53 20110004182"
            autoCapitalize="characters"
          />
          <SelectField
            label="Vehicle class"
            name="vehicleClass"
            options={CLASSES}
            defaultValue={licence?.vehicleClass}
          />
          <TextField
            label="Valid until"
            name="expiresOn"
            type="date"
            min={today()}
            defaultValue={licence?.expiresOn}
            required
          />
          {error && (
            <p role="alert" className="text-sm font-semibold text-danger">
              {error.message}
            </p>
          )}
          <Button type="submit" loading={isPending} className="w-full">
            Save licence
          </Button>
        </form>
      </Sheet>
    </Card>
  )
}
