import { useId, type FormEvent } from 'react'
import { Button } from '@/components/ui/Button'
import { FieldMessage } from '@/components/ui/FieldMessage'
import { Sheet } from '@/components/ui/Sheet'

interface ReasonSheetProps {
  open: boolean
  title: string
  body: string
  confirmLabel: string
  loading: boolean
  error: Error | null
  onConfirm: (reason: string) => void
  onClose: () => void
}

/** Asks for the reason before an action that affects someone else. */
export function ReasonSheet({
  open,
  title,
  body,
  confirmLabel,
  loading,
  error,
  onConfirm,
  onClose,
}: ReasonSheetProps) {
  const id = useId()

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    onConfirm(String(new FormData(event.currentTarget).get('reason')).trim())
  }

  return (
    <Sheet open={open} onClose={onClose} title={title}>
      <form onSubmit={submit}>
        <p className="mb-4 text-muted">{body}</p>
        <label htmlFor={id} className="mb-1.5 block text-sm font-semibold">
          Reason
        </label>
        <textarea
          id={id}
          name="reason"
          rows={3}
          required
          minLength={3}
          maxLength={300}
          className="w-full rounded-xl border border-line bg-canvas px-4 py-3 text-base outline-none focus:border-primary"
        />
        <FieldMessage error={error?.message} />
        <div className="mt-6 grid grid-cols-2 gap-3">
          <Button variant="secondary" onClick={onClose}>
            Go back
          </Button>
          <Button type="submit" variant="danger" loading={loading}>
            {confirmLabel}
          </Button>
        </div>
      </form>
    </Sheet>
  )
}
