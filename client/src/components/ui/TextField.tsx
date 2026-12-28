import { useId, type InputHTMLAttributes } from 'react'
import { FieldMessage } from '@/components/ui/FieldMessage'

interface TextFieldProps extends InputHTMLAttributes<HTMLInputElement> {
  label: string
  hint?: string
  error?: string
}

export function TextField({ label, hint, error, ...props }: TextFieldProps) {
  const id = useId()
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-sm font-semibold">
        {label}
      </label>
      <input
        id={id}
        aria-invalid={error ? true : undefined}
        aria-describedby={hint || error ? `${id}-message` : undefined}
        className="min-h-12 w-full rounded-xl border border-line aria-invalid:border-danger bg-canvas px-4 text-base outline-none placeholder:text-muted focus:border-primary"
        {...props}
      />
      <FieldMessage id={`${id}-message`} hint={hint} error={error} />
    </div>
  )
}
