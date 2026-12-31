import { useRef, useState, type FormEvent, type ReactNode } from 'react'
import type { z } from 'zod'
import { RatingField } from '@/components/service/RatingField'
import { Button } from '@/components/ui/Button'
import { FieldMessage } from '@/components/ui/FieldMessage'
import { SelectField } from '@/components/ui/SelectField'
import { Switch } from '@/components/ui/Switch'
import { TextAreaField } from '@/components/ui/TextAreaField'
import { TextField } from '@/components/ui/TextField'
import { fromDateTimeInput, toDateTimeInput } from '@/lib/dateTime'
import { getFieldErrors, getFormError } from '@/lib/formErrors'
import { getIn, setIn, type Values } from '@/lib/paths'

export interface FormField {
  /** May be nested, such as "pricing.perKm". */
  name: string
  label: string
  type?:
    | 'text'
    | 'textarea'
    | 'number'
    | 'date'
    | 'time'
    | 'datetime'
    | 'tel'
    | 'email'
    | 'select'
    | 'multi'
    | 'switch'
    | 'rating'
  options?: { value: string; label: string }[]
  hint?: string
  placeholder?: string
  min?: number | string
  max?: number | string
  maxLength?: number
  /** Takes half the row on wider screens. */
  isHalf?: boolean
  /** Starts a new part of the form with this heading. */
  heading?: string
  showIf?: (values: Values) => boolean
}

interface SchemaFormProps<Schema extends z.ZodType> {
  fields: FormField[]
  schema: Schema
  defaults?: object
  submitLabel: string
  variant?: 'primary' | 'danger'
  /** Rejecting shows the reason in the form, next to its field when the API names one. */
  onSubmit: (values: z.output<Schema>) => unknown
  /** Other controls above the button. */
  children?: ReactNode
  isBusy?: boolean
}

/** Text in a field becomes the value the schema expects. An empty field counts as left out. */
function toValue({ type }: FormField, value: unknown): unknown {
  if (value === '' || value === undefined || value === null) return undefined
  if (type === 'number') return Number(value)
  if (type === 'datetime') return fromDateTimeInput(value as string)
  return typeof value === 'string' ? value.trim() : value
}

function toInput({ type }: FormField, value: unknown): unknown {
  if (type === 'datetime' && typeof value === 'number') return toDateTimeInput(value)
  if (type === 'switch') return value ?? false
  if (type === 'multi') return value ?? []
  return typeof value === 'number' && type !== 'rating' ? String(value) : (value ?? '')
}

/** A form described by its fields. The Zod schema decides what is allowed. */
export function SchemaForm<Schema extends z.ZodType>({
  fields,
  schema,
  defaults = {},
  submitLabel,
  variant = 'primary',
  onSubmit,
  children,
  isBusy = false,
}: SchemaFormProps<Schema>) {
  const formRef = useRef<HTMLFormElement>(null)
  const [values, setValues] = useState<Values>(() =>
    Object.fromEntries(fields.map((field) => [field.name, toInput(field, getIn(defaults as Values, field.name))])),
  )
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [formError, setFormError] = useState<string>()
  const [isPending, setIsPending] = useState(false)
  const visible = fields.filter(({ showIf }) => !showIf || showIf(values))

  function show(next: Record<string, string>, message?: string) {
    setErrors(next)
    // A problem with something that has no field of its own is shown for the whole form.
    const other = Object.entries(next).find(([name]) => !visible.some((field) => field.name === name))
    setFormError(message ?? other?.[1])
    const first = visible.find(({ name }) => next[name])
    if (first) formRef.current?.querySelector<HTMLElement>(`[data-field="${first.name}"] :is(input, select, textarea, button)`)?.focus()
  }

  async function submit(event: FormEvent) {
    event.preventDefault()
    const input = visible.reduce<Values>(
      (result, field) => setIn(result, field.name, toValue(field, values[field.name])),
      {},
    )
    const result = schema.safeParse(input)
    if (!result.success) {
      const next: Record<string, string> = {}
      for (const { path, message } of result.error.issues) next[path.join('.')] ??= message
      show(next)
      return
    }
    show({})
    setIsPending(true)
    try {
      await onSubmit(result.data)
    } catch (cause) {
      const error = cause instanceof Error ? cause : new Error('Something went wrong. Try again.')
      show(getFieldErrors(error), getFormError(error))
    } finally {
      setIsPending(false)
    }
  }

  return (
    <form ref={formRef} noValidate onSubmit={(event) => void submit(event)} className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        {visible.map((field) => (
          <div
            key={field.name}
            data-field={field.name}
            className={field.isHalf ? '' : 'sm:col-span-2'}
          >
            {field.heading && <h3 className="mb-3 border-t border-line pt-4 font-bold">{field.heading}</h3>}
            <Control
              field={field}
              value={values[field.name]}
              error={errors[field.name]}
              onChange={(value) => setValues((current) => ({ ...current, [field.name]: value }))}
            />
          </div>
        ))}
      </div>
      {children}
      <FieldMessage error={formError} />
      <Button type="submit" variant={variant} loading={isPending} disabled={isBusy} className="w-full">
        {submitLabel}
      </Button>
    </form>
  )
}

interface ControlProps {
  field: FormField
  value: unknown
  error?: string
  onChange: (value: unknown) => void
}

function Control({ field, value, error, onChange }: ControlProps) {
  const { name, label, type = 'text', options = [], hint, placeholder, min, max, maxLength } = field
  const text = String(value ?? '')
  const common = { label, name, hint, error, value: text }

  switch (type) {
    case 'textarea':
      return (
        <TextAreaField
          {...common}
          placeholder={placeholder}
          maxLength={maxLength}
          onChange={(event) => onChange(event.target.value)}
        />
      )
    case 'select':
      return (
        <SelectField
          {...common}
          options={[{ value: '', label: 'Choose one' }, ...options]}
          onChange={(event) => onChange(event.target.value)}
        />
      )
    case 'switch':
      return (
        <Switch label={label} description={hint ?? ''} checked={Boolean(value)} onChange={onChange} />
      )
    case 'rating':
      return <RatingField label={label} value={Number(value) || 0} error={error} onChange={onChange} />
    case 'multi': {
      const chosen = value as string[]
      return (
        <fieldset>
          <legend className="mb-1.5 text-sm font-semibold">{label}</legend>
          <div className="flex flex-wrap gap-2">
            {options.map((option) => (
              <label
                key={option.value}
                className="flex min-h-11 cursor-pointer items-center gap-2 rounded-xl border border-line px-3 text-sm font-semibold has-checked:border-primary has-checked:bg-mint"
              >
                <input
                  type="checkbox"
                  checked={chosen.includes(option.value)}
                  onChange={(event) =>
                    onChange(
                      event.target.checked
                        ? [...chosen, option.value]
                        : chosen.filter((item) => item !== option.value),
                    )
                  }
                  className="size-4 accent-primary"
                />
                {option.label}
              </label>
            ))}
          </div>
          <FieldMessage hint={hint} error={error} />
        </fieldset>
      )
    }
    default:
      return (
        <TextField
          {...common}
          type={type === 'datetime' ? 'datetime-local' : type}
          inputMode={type === 'number' ? 'decimal' : undefined}
          step={type === 'number' ? 'any' : undefined}
          placeholder={placeholder}
          min={min}
          max={max}
          maxLength={maxLength}
          onChange={(event) => onChange(event.target.value)}
        />
      )
  }
}
