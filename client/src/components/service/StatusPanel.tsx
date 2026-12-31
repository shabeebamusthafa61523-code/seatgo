import type { LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'

export interface PanelContent {
  icon: LucideIcon
  tone: 'waiting' | 'active' | 'done' | 'bad'
  title: string
  body: string
}

const TONES = {
  waiting: 'bg-accent-soft text-accent-ink',
  active: 'bg-primary text-white',
  done: 'bg-mint text-primary-dark',
  bad: 'bg-danger-soft text-danger',
}

/** The state of a booking in one sentence. Changes are read out by screen readers. */
export function StatusPanel({ panel, children }: { panel: PanelContent; children?: ReactNode }) {
  const { icon: Icon, tone, title, body } = panel
  return (
    <div
      role="status"
      className={`flex items-start gap-4 rounded-card p-5 transition-colors duration-500 ${TONES[tone]}`}
    >
      <Icon className="size-8 shrink-0" aria-hidden />
      <div className="min-w-0 flex-1">
        <h2 className="text-xl font-extrabold tracking-tight">{title}</h2>
        <p className="mt-0.5 text-[15px]">{body}</p>
        {children}
      </div>
    </div>
  )
}
