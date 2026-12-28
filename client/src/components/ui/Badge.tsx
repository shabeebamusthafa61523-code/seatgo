import type { ReactNode } from 'react'

export type Tone = 'green' | 'amber' | 'grey' | 'red'

const TONES: Record<Tone, string> = {
  green: 'bg-mint text-primary-dark',
  amber: 'bg-accent-soft text-accent-ink',
  grey: 'bg-[#e9efec] text-ink',
  red: 'bg-danger-soft text-danger',
}

export function Badge({ tone, children }: { tone: Tone; children: ReactNode }) {
  return (
    <span className={`shrink-0 rounded-lg px-2.5 py-1 text-xs font-bold ${TONES[tone]}`}>
      {children}
    </span>
  )
}
