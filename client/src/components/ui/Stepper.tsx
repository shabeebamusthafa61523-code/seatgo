import { Minus, Plus } from 'lucide-react'

interface StepperProps {
  label: string
  value: number
  max: number
  onChange: (value: number) => void
}

const BUTTON =
  'grid size-12 place-items-center rounded-xl bg-mint text-primary-dark transition hover:bg-[#d9eee4] disabled:opacity-40'

export function Stepper({ label, value, max, onChange }: StepperProps) {
  return (
    <div role="group" aria-label={label} className="flex items-center gap-1">
      <button
        type="button"
        aria-label={`Fewer: ${label}`}
        disabled={value <= 1}
        onClick={() => onChange(value - 1)}
        className={BUTTON}
      >
        <Minus className="size-5" />
      </button>
      <output className="w-9 text-center text-lg font-bold">{value}</output>
      <button
        type="button"
        aria-label={`More: ${label}`}
        disabled={value >= max}
        onClick={() => onChange(value + 1)}
        className={BUTTON}
      >
        <Plus className="size-5" />
      </button>
    </div>
  )
}
