import type { ReactNode } from 'react'
import { readPhoto } from '@/lib/image'

interface PhotoButtonProps {
  className: string
  onPhoto: (dataUrl: string) => void
  onError: (message: string) => void
  children: ReactNode
}

/** A file picker styled as a button. The photo stays in this browser. */
export function PhotoButton({ className, onPhoto, onError, children }: PhotoButtonProps) {
  async function choose(input: HTMLInputElement) {
    const file = input.files?.[0]
    // Cleared so that choosing the same file again still counts as a change.
    input.value = ''
    if (!file) return
    try {
      onPhoto(await readPhoto(file))
    } catch (error) {
      onError((error as Error).message)
    }
  }

  return (
    <label
      className={`cursor-pointer has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-primary ${className}`}
    >
      <input
        type="file"
        accept="image/*"
        className="sr-only"
        onChange={(event) => choose(event.currentTarget)}
      />
      {children}
    </label>
  )
}
