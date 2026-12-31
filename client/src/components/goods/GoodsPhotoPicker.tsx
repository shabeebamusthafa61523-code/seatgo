import { useEffect, useRef, useState } from 'react'
import { ImagePlus, X } from 'lucide-react'
import { FieldMessage } from '@/components/ui/FieldMessage'
import { uploadFile, type UploadPurpose } from '@/services/upload.service'

/** The preview is the file on this device: the uploaded one is private and has no public link. */
export interface PickedPhoto {
  id: string
  preview: string
}

interface GoodsPhotoPickerProps {
  label: string
  purpose: UploadPurpose
  max: number
  hint: string
  photos: PickedPhoto[]
  onChange: (update: (photos: PickedPhoto[]) => PickedPhoto[]) => void
  onBusy: (isBusy: boolean) => void
}

export function GoodsPhotoPicker({
  label,
  purpose,
  max,
  hint,
  photos,
  onChange,
  onBusy,
}: GoodsPhotoPickerProps) {
  const [isUploading, setIsUploading] = useState(false)
  const [error, setError] = useState<string>()
  const fileRef = useRef<HTMLInputElement>(null)
  const previews = useRef(new Set<string>())

  useEffect(() => {
    const created = previews.current
    return () => created.forEach((url) => URL.revokeObjectURL(url))
  }, [])

  async function add(file: File | undefined) {
    if (!file) return
    setIsUploading(true)
    onBusy(true)
    setError(undefined)
    try {
      const { id } = await uploadFile(file, purpose)
      const preview = URL.createObjectURL(file)
      previews.current.add(preview)
      onChange((current) => [...current, { id, preview }])
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not upload this photo')
    } finally {
      setIsUploading(false)
      onBusy(false)
      if (fileRef.current) fileRef.current.value = ''
    }
  }

  return (
    <div>
      <div className="grid grid-cols-3 gap-3">
        {photos.map(({ id, preview }, index) => (
          <div key={id} className="relative aspect-4/3">
            <img
              src={preview}
              alt={`${label} ${index + 1}`}
              className="size-full rounded-xl object-cover"
            />
            <button
              type="button"
              aria-label={`Remove ${label.toLowerCase()} ${index + 1}`}
              onClick={() => onChange((current) => current.filter((photo) => photo.id !== id))}
              className="absolute top-0 right-0 grid size-11 place-items-center"
            >
              <span className="grid size-7 place-items-center rounded-full bg-ink text-white">
                <X className="size-4" />
              </span>
            </button>
          </div>
        ))}
        {photos.length < max && (
          <button
            type="button"
            disabled={isUploading}
            onClick={() => fileRef.current?.click()}
            className="flex aspect-4/3 flex-col items-center justify-center gap-1 rounded-xl border border-dashed border-line bg-canvas text-xs font-semibold text-muted hover:text-ink disabled:opacity-60"
          >
            <ImagePlus className="size-5" aria-hidden />
            {isUploading ? 'Uploading…' : 'Add photo'}
          </button>
        )}
      </div>
      <input
        ref={fileRef}
        type="file"
        aria-label={`${label} file`}
        accept="image/jpeg,image/png,image/webp"
        className="hidden"
        onChange={(event) => void add(event.target.files?.[0])}
      />
      <FieldMessage hint={hint} error={error} />
    </div>
  )
}
