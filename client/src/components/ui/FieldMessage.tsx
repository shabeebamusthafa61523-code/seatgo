interface FieldMessageProps {
  id?: string
  hint?: string
  error?: string
}

/** Help text under a form control. An error replaces the hint. */
export function FieldMessage({ id, hint, error }: FieldMessageProps) {
  if (error) {
    return (
      <p id={id} data-error role="alert" className="mt-1.5 text-sm font-semibold text-danger">
        {error}
      </p>
    )
  }
  return hint ? (
    <p id={id} className="mt-1.5 text-sm text-muted">
      {hint}
    </p>
  ) : null
}
