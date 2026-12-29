import { useState, type FormEvent } from 'react'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { DetailList } from '@/components/ui/DetailList'
import { FieldMessage } from '@/components/ui/FieldMessage'
import { Sheet } from '@/components/ui/Sheet'
import { TextField } from '@/components/ui/TextField'
import { useUpdatePersonalInfo } from '@/hooks/useProfile'
import { getFieldErrors, getFormError } from '@/lib/formErrors'
import { isSamePhone, PHONE_PATTERN, PHONE_TITLE } from '@/lib/phone'
import { useUiStore } from '@/stores/ui.store'
import type { PersonalInfo } from '@/types/profile'

export function PersonalInfoCard({ info }: { info: PersonalInfo }) {
  const { mutate, isPending, error, reset } = useUpdatePersonalInfo()
  const showToast = useUiStore((state) => state.showToast)
  const [isEditing, setIsEditing] = useState(false)
  const [phone, setPhone] = useState(info.phone)
  const isNewPhone = !isSamePhone(phone, info.phone)
  const fields = getFieldErrors(error)

  function edit() {
    reset()
    setPhone(info.phone)
    setIsEditing(true)
  }

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const read = (name: string) => String(form.get(name)).trim()
    mutate(
      {
        name: read('name'),
        phone: read('phone'),
        email: read('email') || undefined,
        currentPassword: isNewPhone ? String(form.get('currentPassword')) : undefined,
      },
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
          onClick={edit}
          className="-my-2 min-h-11 px-2 text-sm font-bold text-primary-dark hover:underline"
        >
          Edit
        </button>
      }
    >
      <DetailList
        items={[
          ['Name', info.name],
          ['Phone', info.phone],
          ['Email', info.email ?? 'Not added'],
        ]}
      />
      <Sheet open={isEditing} onClose={() => setIsEditing(false)} title="Edit your details">
        <form onSubmit={save} className="space-y-4">
          <TextField
            label="Name"
            name="name"
            defaultValue={info.name}
            required
            pattern=".*\S.*"
            maxLength={80}
            autoComplete="name"
            error={fields.name}
          />
          <TextField
            label="Phone"
            name="phone"
            type="tel"
            value={phone}
            onChange={(event) => setPhone(event.target.value)}
            required
            pattern={PHONE_PATTERN}
            title={PHONE_TITLE}
            autoComplete="tel"
            error={fields.phone}
          />
          {isNewPhone && (
            <TextField
              label="Current password"
              name="currentPassword"
              type="password"
              required
              maxLength={128}
              autoComplete="current-password"
              hint="Needed because you sign in with your phone number"
              error={fields.currentPassword}
            />
          )}
          <TextField
            label="Email (optional)"
            name="email"
            type="email"
            defaultValue={info.email}
            autoComplete="email"
            error={fields.email}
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
