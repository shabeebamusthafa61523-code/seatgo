import { Button } from '@/components/ui/Button'
import { Sheet } from '@/components/ui/Sheet'

interface ConfirmSheetProps {
  open: boolean
  title: string
  body: string
  confirmLabel: string
  dismissLabel: string
  variant?: 'primary' | 'danger'
  loading: boolean
  error: Error | null
  onConfirm: () => void
  onClose: () => void
}

export function ConfirmSheet({
  open,
  title,
  body,
  confirmLabel,
  dismissLabel,
  variant = 'danger',
  loading,
  error,
  onConfirm,
  onClose,
}: ConfirmSheetProps) {
  return (
    <Sheet open={open} onClose={onClose} title={title}>
      <p className="text-muted">{body}</p>
      {error && (
        <p role="alert" className="mt-3 text-sm font-semibold text-danger">
          {error.message}
        </p>
      )}
      <div className="mt-6 grid grid-cols-2 gap-3">
        <Button variant="secondary" onClick={onClose}>
          {dismissLabel}
        </Button>
        <Button variant={variant} loading={loading} onClick={onConfirm}>
          {confirmLabel}
        </Button>
      </div>
    </Sheet>
  )
}
