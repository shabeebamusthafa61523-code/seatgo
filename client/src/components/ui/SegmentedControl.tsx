interface SegmentedControlProps<Value extends string> {
  label: string
  options: { value: Value; label: string }[]
  value: Value
  onChange: (value: Value) => void
}

export function SegmentedControl<Value extends string>({
  label,
  options,
  value,
  onChange,
}: SegmentedControlProps<Value>) {
  return (
    <div role="group" aria-label={label} className="flex gap-1 rounded-xl bg-[#e9efec] p-1">
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          aria-pressed={option.value === value}
          onClick={() => onChange(option.value)}
          className="min-h-11 flex-1 rounded-lg px-1 text-sm font-semibold text-muted transition aria-pressed:bg-white aria-pressed:text-primary-dark aria-pressed:shadow-card"
        >
          {option.label}
        </button>
      ))}
    </div>
  )
}
