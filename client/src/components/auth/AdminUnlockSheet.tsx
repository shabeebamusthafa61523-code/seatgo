import { useState, type FormEvent } from 'react'
import { createPortal } from 'react-dom'
import { useNavigate } from 'react-router-dom'
import { Button } from '@/components/ui/Button'
import { FieldMessage } from '@/components/ui/FieldMessage'
import { Sheet } from '@/components/ui/Sheet'
import { TextField } from '@/components/ui/TextField'
import { loginWithAdminPin } from '@/services/auth.service'

interface AdminUnlockSheetProps {
  open: boolean
  onClose: () => void
}

/** Hidden admin PIN sheet triggered by tapping the logo 5 times. Verified on the server. */
export function AdminUnlockSheet({ open, onClose }: AdminUnlockSheetProps) {
  const navigate = useNavigate()
  const [pin, setPin] = useState('')
  const [error, setError] = useState<string>()
  const [isSubmitting, setIsSubmitting] = useState(false)

  function handleClose() {
    setError(undefined)
    setPin('')
    onClose()
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError(undefined)
    setIsSubmitting(true)
    try {
      await loginWithAdminPin(pin)
      setPin('')
      onClose()
      await navigate('/admin')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Invalid admin PIN.')
    } finally {
      setIsSubmitting(false)
    }
  }

  return createPortal(
    <div onClick={(event) => event.stopPropagation()}>
      <Sheet open={open} title="Admin PIN" onClose={handleClose}>
        <p className="mb-4 text-sm text-muted">
          Enter your admin PIN to open the admin panel.
        </p>
        <form onSubmit={(event) => void handleSubmit(event)} className="space-y-4">
          <TextField
            label="PIN"
            name="pin"
            type="password"
            inputMode="numeric"
            value={pin}
            onChange={(event) => setPin(event.target.value)}
            placeholder="Enter PIN"
            autoComplete="off"
            required
            minLength={4}
            maxLength={32}
          />
          <FieldMessage error={error} />
          <Button type="submit" loading={isSubmitting} className="w-full">
            Unlock admin panel
          </Button>
        </form>
      </Sheet>
    </div>,
    document.body,
  )
}
