import { useState } from 'react'
import { Button } from '@/components/ui/Button'
import { Sheet } from '@/components/ui/Sheet'
import { useCancelBooking } from '@/hooks/useBookings'
import { useUiStore } from '@/stores/ui.store'

export function CancelBookingButton({ bookingId }: { bookingId: string }) {
  const [open, setOpen] = useState(false)
  const showToast = useUiStore((state) => state.showToast)
  const { mutate, isPending, error } = useCancelBooking()

  function confirm() {
    mutate(bookingId, {
      onSuccess: () => {
        setOpen(false)
        showToast('Booking cancelled')
      },
    })
  }

  return (
    <>
      <Button variant="danger" onClick={() => setOpen(true)}>
        Cancel booking
      </Button>
      <Sheet open={open} onClose={() => setOpen(false)} title="Cancel this booking?">
        <p className="text-muted">Your seat will be released to other passengers.</p>
        {error && (
          <p role="alert" className="mt-3 text-sm font-semibold text-danger">
            {error.message}
          </p>
        )}
        <div className="mt-6 grid grid-cols-2 gap-3">
          <Button variant="secondary" onClick={() => setOpen(false)}>
            Keep it
          </Button>
          <Button variant="danger" loading={isPending} onClick={confirm}>
            Cancel booking
          </Button>
        </div>
      </Sheet>
    </>
  )
}
