interface SkeletonListProps {
  count: number
  /** Height and any other classes for each placeholder. */
  itemClassName: string
  className?: string
}

export function SkeletonList({ count, itemClassName, className = 'space-y-3' }: SkeletonListProps) {
  return (
    <div role="status" className={className}>
      <span className="sr-only">Loading…</span>
      {Array.from({ length: count }, (_, index) => (
        <div key={index} className={`animate-pulse rounded-card bg-[#e9efec] ${itemClassName}`} />
      ))}
    </div>
  )
}
