import { useState, type ReactNode } from 'react'
import { z } from 'zod'
import { SchemaForm, type FormField } from '@/components/service/SchemaForm'
import { Button } from '@/components/ui/Button'
import { Sheet } from '@/components/ui/Sheet'
import { useUiStore } from '@/stores/ui.store'

interface ActionFormProps<Schema extends z.ZodType> {
  label: ReactNode
  title: string
  body?: string
  confirmLabel: string
  doneMessage: string
  variant?: 'primary' | 'secondary' | 'danger'
  className?: string
  disabled?: boolean
  /** Without fields it only asks for confirmation. */
  fields?: FormField[]
  schema?: Schema
  defaults?: object
  children?: ReactNode
  isBusy?: boolean
  onSubmit: (values: z.output<Schema>) => unknown
}

const NOTHING = z.object({})

/** A button that opens a form or a question in a sheet, and closes it when the change is made. */
export function ActionForm<Schema extends z.ZodType = typeof NOTHING>({
  label,
  title,
  body,
  confirmLabel,
  doneMessage,
  variant = 'primary',
  className,
  disabled,
  fields = [],
  schema,
  defaults,
  children,
  isBusy,
  onSubmit,
}: ActionFormProps<Schema>) {
  const [isOpen, setIsOpen] = useState(false)
  const showToast = useUiStore((state) => state.showToast)

  return (
    <>
      <Button variant={variant} className={className} disabled={disabled} onClick={() => setIsOpen(true)}>
        {label}
      </Button>
      <Sheet open={isOpen} onClose={() => setIsOpen(false)} title={title}>
        {body && <p className="mb-4 text-muted">{body}</p>}
        <SchemaForm
          fields={fields}
          schema={(schema ?? NOTHING) as Schema}
          defaults={defaults}
          submitLabel={confirmLabel}
          variant={variant === 'danger' ? 'danger' : 'primary'}
          isBusy={isBusy}
          onSubmit={async (values) => {
            await onSubmit(values)
            setIsOpen(false)
            showToast(doneMessage)
          }}
        >
          {children}
        </SchemaForm>
      </Sheet>
    </>
  )
}
