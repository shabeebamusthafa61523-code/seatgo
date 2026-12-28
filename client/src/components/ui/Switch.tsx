interface SwitchProps {
  label: string
  description: string
  checked: boolean
  onChange: (checked: boolean) => void
}

export function Switch({ label, description, checked, onChange }: SwitchProps) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className="group flex min-h-14 w-full items-center justify-between gap-4 py-3 text-left"
    >
      <span>
        <span className="block font-semibold">{label}</span>
        <span className="block text-sm text-muted">{description}</span>
      </span>
      <span className="h-7 w-12 shrink-0 rounded-full bg-[#b9c5bf] p-0.5 transition group-aria-checked:bg-primary">
        <span className="block size-6 rounded-full bg-white shadow transition group-aria-checked:translate-x-5" />
      </span>
    </button>
  )
}
