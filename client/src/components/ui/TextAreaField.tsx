import { useId, type TextareaHTMLAttributes } from 'react'
import { FieldMessage } from '@/components/ui/FieldMessage'

interface TextAreaFieldProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  label: string
  hint?: string
  error?: string
}

export function TextAreaField({ label, hint, error, ...props }: TextAreaFieldProps) {
  const id = useId()
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-sm font-semibold">
        {label}
      </label>
      <textarea
        id={id}
        rows={3}
        aria-invalid={error ? true : undefined}
        aria-describedby={hint || error ? `${id}-message` : undefined}
        className="w-full rounded-xl border border-line bg-canvas px-4 py-3 text-base outline-none placeholder:text-muted focus:border-primary aria-invalid:border-danger"
        {...props}
      />
      <FieldMessage id={`${id}-message`} hint={hint} error={error} />
    </div>
  )
}
