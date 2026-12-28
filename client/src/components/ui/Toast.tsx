import { useEffect } from 'react'
import { useUiStore } from '@/stores/ui.store'

const VISIBLE_MS = 3500

export function Toast() {
  const { toast, hideToast } = useUiStore()

  useEffect(() => {
    if (!toast) return
    const timer = setTimeout(hideToast, VISIBLE_MS)
    return () => clearTimeout(timer)
  }, [toast, hideToast])

  return (
    <div
      role="status"
      className="pointer-events-none fixed inset-x-4 bottom-[calc(5.5rem+env(safe-area-inset-bottom))] z-50 flex justify-center md:bottom-8"
    >
      {toast && (
        <p
          key={toast.id}
          className="animate-sheet rounded-xl bg-ink px-5 py-3 text-sm font-semibold text-white shadow-raised"
        >
          {toast.message}
        </p>
      )}
    </div>
  )
}
