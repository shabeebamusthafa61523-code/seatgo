import { OpenFileButton } from '@/components/admin/OpenFileButton'

interface GoodsFilesProps {
  ids: string[]
  label: string
  hint?: string
  getUrl: (fileId: string) => Promise<string>
}

/** Private photos of a booking. Each link is temporary and requested when someone opens it. */
export function GoodsFiles({ ids, label, hint, getUrl }: GoodsFilesProps) {
  if (ids.length === 0) return null
  return (
    <div className="mt-3 border-t border-line pt-3">
      <ul className="flex flex-wrap gap-x-5">
        {ids.map((id, index) => (
          <li key={id}>
            <OpenFileButton label={`${label} ${index + 1}`} getUrl={() => getUrl(id)} />
          </li>
        ))}
      </ul>
      {hint && <p className="text-sm text-muted">{hint}</p>}
    </div>
  )
}
