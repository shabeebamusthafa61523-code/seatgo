import type { ReactNode } from 'react'

const TONES = {
  info: 'bg-mint text-primary-dark',
  warning: 'bg-accent-soft text-accent-ink',
  danger: 'bg-danger-soft text-danger',
}

export function Notice({ tone = 'info', children }: { tone?: keyof typeof TONES; children: ReactNode }) {
  return <div className={`rounded-card p-4 text-sm font-semibold ${TONES[tone]}`}>{children}</div>
}
