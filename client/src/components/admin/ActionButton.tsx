import { useState } from 'react'
import { ReasonSheet } from '@/components/admin/ReasonSheet'
import { Button } from '@/components/ui/Button'
import { useUiStore } from '@/stores/ui.store'

interface ActionButtonProps {
  label: string
  title: string
  body: string
  confirmLabel: string
  doneMessage: string
  variant?: 'primary' | 'secondary' | 'danger'
  /** What the text is, when it is not a reason. */
  textLabel?: string
  maxLength?: number
  className?: string
  onConfirm: (text: string) => Promise<unknown>
}

/** A decision that needs a written reason: the button, its sheet and the result. */
export function ActionButton({
  label,
  title,
  body,
  confirmLabel,
  doneMessage,
  variant = 'danger',
  textLabel,
  maxLength,
  className,
  onConfirm,
}: ActionButtonProps) {
  const [isOpen, setIsOpen] = useState(false)
  const [isPending, setIsPending] = useState(false)
  const [error, setError] = useState<Error | null>(null)
  const showToast = useUiStore((state) => state.showToast)

  async function confirm(text: string) {
    setIsPending(true)
    setError(null)
    try {
      await onConfirm(text)
      setIsOpen(false)
      showToast(doneMessage)
    } catch (cause) {
      setError(cause as Error)
    } finally {
      setIsPending(false)
    }
  }

  return (
    <>
      <Button
        variant={variant}
        className={className}
        onClick={() => {
          setError(null)
          setIsOpen(true)
        }}
      >
        {label}
      </Button>
      <ReasonSheet
        open={isOpen}
        title={title}
        body={body}
        confirmLabel={confirmLabel}
        variant={variant === 'danger' ? 'danger' : 'primary'}
        label={textLabel}
        maxLength={maxLength}
        loading={isPending}
        error={error}
        onConfirm={(text) => void confirm(text)}
        onClose={() => setIsOpen(false)}
      />
    </>
  )
}
