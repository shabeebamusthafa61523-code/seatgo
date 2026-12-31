import { useId, type SelectHTMLAttributes } from 'react'
import { FieldMessage } from '@/components/ui/FieldMessage'

interface SelectFieldProps extends SelectHTMLAttributes<HTMLSelectElement> {
  label: string
  options: { value: string; label: string }[]
  hint?: string
  error?: string
}

export function SelectField({ label, options, hint, error, ...props }: SelectFieldProps) {
  const id = useId()
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-sm font-semibold">
        {label}
      </label>
      <select
        id={id}
        aria-invalid={error ? true : undefined}
        aria-describedby={hint || error ? `${id}-message` : undefined}
        className="min-h-12 w-full rounded-xl border border-line bg-canvas px-3 text-base outline-none focus:border-primary aria-invalid:border-danger"
        {...props}
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
      <FieldMessage id={`${id}-message`} hint={hint} error={error} />
    </div>
  )
}
