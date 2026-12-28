import { useId } from 'react'

interface StopPickerProps {
  label: string
  stops: string[]
  value: string
  onChange: (stop: string) => void
}

export function StopPicker({ label, stops, value, onChange }: StopPickerProps) {
  const name = useId()
  return (
    <fieldset>
      <legend className="mb-2 text-sm font-semibold text-muted">{label}</legend>
      <div className="space-y-2">
        {stops.map((stop) => (
          <label
            key={stop}
            className="flex min-h-12 cursor-pointer items-center gap-3 rounded-xl border border-line px-4 text-[15px] font-semibold transition hover:border-primary has-checked:border-primary has-checked:bg-mint"
          >
            <input
              type="radio"
              name={name}
              checked={stop === value}
              onChange={() => onChange(stop)}
              className="size-5 shrink-0 accent-primary"
            />
            {stop}
          </label>
        ))}
      </div>
    </fieldset>
  )
}
