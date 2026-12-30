import { useState } from 'react'
import { ExternalLink } from 'lucide-react'
import { openFile } from '@/lib/openFile'
import { useUiStore } from '@/stores/ui.store'

interface OpenFileButtonProps {
  label: string
  getUrl: () => Promise<string>
}

/** Asks for the private link only when someone wants to look, because each look is recorded. */
export function OpenFileButton({ label, getUrl }: OpenFileButtonProps) {
  const [isOpening, setIsOpening] = useState(false)
  const showToast = useUiStore((state) => state.showToast)

  async function open() {
    setIsOpening(true)
    try {
      await openFile(getUrl)
    } catch (error) {
      showToast(error instanceof Error ? error.message : 'Could not open this file')
    } finally {
      setIsOpening(false)
    }
  }

  return (
    <button
      type="button"
      disabled={isOpening}
      onClick={() => void open()}
      className="inline-flex min-h-11 items-center gap-2 text-sm font-bold text-primary-dark hover:underline disabled:opacity-60"
    >
      <ExternalLink className="size-4" aria-hidden />
      {isOpening ? 'Opening…' : label}
    </button>
  )
}
