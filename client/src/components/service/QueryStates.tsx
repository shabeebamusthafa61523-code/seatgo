import type { ReactNode } from 'react'
import { AdminDetails } from '@/components/admin/AdminDetails'

interface QueryStatesProps<Item> {
  query: { data?: Item; error: Error | null; refetch: () => unknown }
  children: (item: Item) => ReactNode
}

/** Loading, error and then the content. */
export function QueryStates<Item>({ query, children }: QueryStatesProps<Item>) {
  return <AdminDetails query={query}>{children}</AdminDetails>
}
