interface CountBadgeProps {
  count: number
  /** Read out after the number, for example "unread". */
  label: string
  className?: string
}

/** Place inside a positioned element. Hidden when the count is zero. */
export function CountBadge({ count, label, className = '-top-1.5 -right-2' }: CountBadgeProps) {
  if (!count) return null

  return (
    <span
      className={`absolute grid h-[18px] min-w-[18px] place-items-center rounded-full bg-accent px-1 text-[11px] leading-none font-bold text-ink ${className}`}
    >
      {count}
      <span className="sr-only"> {label}</span>
    </span>
  )
}
