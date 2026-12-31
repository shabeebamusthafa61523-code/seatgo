import { useState } from 'react'
import { ImageOff } from 'lucide-react'
import type { PhotoRef } from '@/types/service'

export function Gallery({ photos, label }: { photos: PhotoRef[]; label: string }) {
  const [current, setCurrent] = useState(0)
  const shown = photos.filter(({ url }) => url)
  const photo = shown[current] ?? shown[0]

  if (!photo) {
    return (
      <div className="grid aspect-video place-items-center rounded-card bg-mint text-primary">
        <span className="flex flex-col items-center gap-2 text-sm font-semibold">
          <ImageOff className="size-7" aria-hidden />
          No photos yet
        </span>
      </div>
    )
  }
  return (
    <div>
      <img
        src={photo.url}
        alt={`${label}, photo ${shown.indexOf(photo) + 1} of ${shown.length}`}
        className="aspect-video w-full rounded-card bg-mint object-cover"
      />
      {shown.length > 1 && (
        <ul className="mt-2 flex gap-2 overflow-x-auto p-0.5">
          {shown.map(({ id, url }, index) => (
            <li key={id} className="shrink-0">
              <button
                type="button"
                aria-label={`Show photo ${index + 1}`}
                aria-pressed={index === current}
                onClick={() => setCurrent(index)}
                className="block rounded-xl ring-primary aria-pressed:ring-2"
              >
                <img src={url} alt="" className="h-14 w-20 rounded-xl object-cover" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
