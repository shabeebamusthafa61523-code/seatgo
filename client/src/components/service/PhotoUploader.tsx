import { GoodsPhotoPicker, type PickedPhoto } from '@/components/goods/GoodsPhotoPicker'
import type { UploadPurpose } from '@/services/upload.service'

interface PhotoUploaderProps {
  label: string
  purpose: UploadPurpose
  max?: number
  hint?: string
  photos: PickedPhoto[]
  onChange: (update: (photos: PickedPhoto[]) => PickedPhoto[]) => void
  onBusy?: (isBusy: boolean) => void
}

/** Uploads photos at once and keeps their IDs. The picker comes from Goods Transport. */
export function PhotoUploader({
  max = 6,
  hint = `JPEG, PNG or WebP, up to 5 MB each. At most ${max}.`,
  onBusy = () => undefined,
  ...props
}: PhotoUploaderProps) {
  return <GoodsPhotoPicker max={max} hint={hint} onBusy={onBusy} {...props} />
}
