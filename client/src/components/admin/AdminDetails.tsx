import type { ReactNode } from 'react'
import { SkeletonList } from '@/components/ui/Skeleton'
import { ErrorState } from '@/components/ui/StateMessage'

interface AdminDetailsProps<Item> {
  query: { data?: Item; error: Error | null; refetch: () => unknown }
  children: (item: Item) => ReactNode
}

/** Loading and error states for a page about one thing. */
export function AdminDetails<Item>({
  query: { data, error, refetch },
  children,
}: AdminDetailsProps<Item>) {
  if (data) return children(data)
  if (error) return <ErrorState error={error} onRetry={refetch} />
  return <SkeletonList count={3} itemClassName="h-40" />
}
