import { useState, type FormEvent } from 'react'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { DetailList } from '@/components/ui/DetailList'
import { FieldMessage } from '@/components/ui/FieldMessage'
import { Sheet } from '@/components/ui/Sheet'
import { TextField } from '@/components/ui/TextField'
import { useUpdateDriverProfile } from '@/hooks/useDriver'
import { pluralize } from '@/lib/format'
import { getFieldErrors, getFormError } from '@/lib/formErrors'
import { useUiStore } from '@/stores/ui.store'
import type { DriverProfile } from '@/types/driver'

/** What passengers read about a driver before they book. */
export function ExperienceCard({ profile }: { profile: DriverProfile }) {
  const { mutate, isPending, error, reset } = useUpdateDriverProfile()
  const showToast = useUiStore((state) => state.showToast)
  const [isEditing, setIsEditing] = useState(false)
  const fields = getFieldErrors(error)

  function edit() {
    reset()
    setIsEditing(true)
  }

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const languages = String(form.get('languages'))
      .split(',')
      .map((language) => language.trim())
      .filter(Boolean)
    mutate(
      { yearsDriving: Number(form.get('yearsDriving')), languages: [...new Set(languages)] },
      {
        onSuccess: () => {
          setIsEditing(false)
          showToast('Details saved')
        },
      },
    )
  }

  return (
    <Card
      title="Experience"
      action={
        <button
          type="button"
          aria-label="Edit experience"
          onClick={edit}
          className="-my-2 min-h-11 px-2 text-sm font-bold text-primary-dark hover:underline"
        >
          Edit
        </button>
      }
    >
      <DetailList
        items={[
          ['Driving for', pluralize(profile.yearsDriving, 'year')],
          ['Speaks', profile.languages.join(', ')],
          ['Trips completed', profile.trips.toLocaleString('en-IN')],
        ]}
      />
      <Sheet open={isEditing} onClose={() => setIsEditing(false)} title="Your experience">
        <form onSubmit={save} className="space-y-4">
          <TextField
            label="Years of driving"
            name="yearsDriving"
            type="number"
            min={0}
            max={70}
            step={1}
            defaultValue={profile.yearsDriving}
            required
            error={fields.yearsDriving}
          />
          <TextField
            label="Languages you speak"
            name="languages"
            defaultValue={profile.languages.join(', ')}
            hint="Separate them with commas"
            required
            pattern=".*[^\s,].*"
            maxLength={200}
            error={Object.entries(fields).find(([path]) => path.startsWith('languages'))?.[1]}
          />
          <FieldMessage error={getFormError(error)} />
          <Button type="submit" loading={isPending} className="w-full">
            Save details
          </Button>
        </form>
      </Sheet>
    </Card>
  )
}
