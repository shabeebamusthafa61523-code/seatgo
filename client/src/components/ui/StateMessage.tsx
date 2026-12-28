import type { ReactNode } from 'react'
import { CloudOff, type LucideIcon } from 'lucide-react'
import { Button } from '@/components/ui/Button'

interface StateMessageProps {
  icon: LucideIcon
  title: string
  body: string
  children?: ReactNode
}

/** Full-width message for empty screens. Pass actions as children. */
export function StateMessage({ icon: Icon, title, body, children }: StateMessageProps) {
  return (
    <div className="flex flex-col items-center rounded-card bg-white px-6 py-10 text-center shadow-card">
      <span className="mb-4 grid size-16 place-items-center rounded-full bg-mint text-primary">
        <Icon className="size-7" aria-hidden />
      </span>
      <h2 className="text-lg font-bold">{title}</h2>
      <p className="mt-1 max-w-xs text-sm text-muted">{body}</p>
      {children && <div className="mt-5 flex flex-wrap justify-center gap-3">{children}</div>}
    </div>
  )
}

export function ErrorState({ error, onRetry }: { error: Error; onRetry: () => void }) {
  return (
    <div role="alert">
      <StateMessage icon={CloudOff} title="This didn’t load" body={error.message}>
        <Button onClick={onRetry}>Try again</Button>
      </StateMessage>
    </div>
  )
}
