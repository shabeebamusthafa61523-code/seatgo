interface StepHeaderProps {
  steps: string[]
  /** Counted from 0. */
  current: number
}

export function StepHeader({ steps, current }: StepHeaderProps) {
  return (
    <div className="mb-5">
      <p className="mb-2 text-sm font-semibold text-muted" aria-live="polite">
        Step {current + 1} of {steps.length}: <span className="text-ink">{steps[current]}</span>
      </p>
      <div className="flex gap-1.5" aria-hidden>
        {steps.map((step, index) => (
          <span
            key={step}
            className={`h-1.5 flex-1 rounded-full ${index <= current ? 'bg-primary' : 'bg-[#dfe6e2]'}`}
          />
        ))}
      </div>
    </div>
  )
}
