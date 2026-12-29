import { useState, type FormEvent } from 'react'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { FieldMessage } from '@/components/ui/FieldMessage'
import { Sheet } from '@/components/ui/Sheet'
import { TextField } from '@/components/ui/TextField'
import { useChangePassword } from '@/hooks/useProfile'
import { getFieldErrors, getFormError } from '@/lib/formErrors'
import { useUiStore } from '@/stores/ui.store'

export function PasswordCard() {
  const { mutate, isPending, error, reset } = useChangePassword()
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
    mutate(
      {
        currentPassword: String(form.get('currentPassword')),
        newPassword: String(form.get('newPassword')),
      },
      {
        onSuccess: () => {
          setIsEditing(false)
          showToast('Password changed')
        },
      },
    )
  }

  return (
    <Card
      title="Password"
      action={
        <button
          type="button"
          onClick={edit}
          aria-label="Change password"
          className="-my-2 min-h-11 px-2 text-sm font-bold text-primary-dark hover:underline"
        >
          Change
        </button>
      }
    >
      <p className="text-sm text-muted">Changing it signs you out on your other devices.</p>
      <Sheet open={isEditing} onClose={() => setIsEditing(false)} title="Change password">
        <form onSubmit={save} className="space-y-4">
          <TextField
            label="Current password"
            name="currentPassword"
            type="password"
            required
            maxLength={128}
            autoComplete="current-password"
            error={fields.currentPassword}
          />
          <TextField
            label="New password"
            name="newPassword"
            type="password"
            required
            minLength={10}
            maxLength={128}
            autoComplete="new-password"
            hint="At least 10 characters"
            error={fields.newPassword}
          />
          <FieldMessage error={getFormError(error)} />
          <Button type="submit" loading={isPending} className="w-full">
            Change password
          </Button>
        </form>
      </Sheet>
    </Card>
  )
}
