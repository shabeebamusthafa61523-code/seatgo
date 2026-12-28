import { useState, type FormEvent } from 'react'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { DetailList } from '@/components/ui/DetailList'
import { Sheet } from '@/components/ui/Sheet'
import { TextField } from '@/components/ui/TextField'
import { useUpdateDriverProfile } from '@/hooks/useDriver'
import { useUiStore } from '@/stores/ui.store'
import type { DriverProfile } from '@/types/driver'

export function DriverInfoCard({ profile }: { profile: DriverProfile }) {
  const [isEditing, setIsEditing] = useState(false)
  const showToast = useUiStore((state) => state.showToast)
  const { mutate, isPending, error } = useUpdateDriverProfile()

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    mutate(
      { name: String(form.get('name')).trim(), phone: String(form.get('phone')).trim() },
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
      title="Personal information"
      action={
        <button
          type="button"
          aria-label="Edit personal information"
          onClick={() => setIsEditing(true)}
          className="-my-2 min-h-11 px-2 text-sm font-bold text-primary-dark hover:underline"
        >
          Edit
        </button>
      }
    >
      <DetailList
        items={[
          ['Name', profile.name],
          ['Phone', profile.phone],
        ]}
      />
      <Sheet open={isEditing} onClose={() => setIsEditing(false)} title="Edit your details">
        <form onSubmit={save} className="space-y-4">
          <TextField
            label="Name"
            name="name"
            defaultValue={profile.name}
            required
            pattern=".*\S.*"
            autoComplete="name"
          />
          <TextField
            label="Phone"
            name="phone"
            type="tel"
            defaultValue={profile.phone}
            required
            pattern="(\+91[ ]?)?[6-9][0-9]{4}[ ]?[0-9]{5}"
            title="Enter a 10-digit Indian mobile number"
            autoComplete="tel"
          />
          {error && (
            <p role="alert" className="text-sm font-semibold text-danger">
              {error.message}
            </p>
          )}
          <Button type="submit" loading={isPending} className="w-full">
            Save details
          </Button>
        </form>
      </Sheet>
    </Card>
  )
}
