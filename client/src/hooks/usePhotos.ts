import { useState } from 'react'
import type { PickedPhoto } from '@/components/goods/GoodsPhotoPicker'
import type { PhotoRef } from '@/types/service'

/** State for a form with photos. */
export function usePhotos(existing: PhotoRef[] = []) {
  const [photos, setPhotos] = useState<PickedPhoto[]>(() =>
    // An empty picture stands for a photo whose link is private.
    existing.map(({ id, url }) => ({ id, preview: url ?? 'data:,' })),
  )
  const [isBusy, setIsBusy] = useState(false)
  return {
    ids: photos.map(({ id }) => id),
    isBusy,
    props: { photos, onChange: setPhotos, onBusy: setIsBusy },
  }
}
