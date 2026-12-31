import { SelectField } from '@/components/ui/SelectField'

interface FilterSelectProps {
  label: string
  options: { value: string; label: string }[]
  value?: string
  onChange: (value: string) => void
}

export function FilterSelect({ label, options, value = '', onChange }: FilterSelectProps) {
  return (
    <div className="mb-4 max-w-sm">
      <SelectField
        label={label}
        options={options}
        value={value}
        onChange={(event) => onChange(event.target.value)}
      />
    </div>
  )
}
