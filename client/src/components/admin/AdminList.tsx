import type { ReactNode } from 'react'
import { ChevronRight, SearchX } from 'lucide-react'
import { Link } from 'react-router-dom'
import { Button } from '@/components/ui/Button'
import { SkeletonList } from '@/components/ui/Skeleton'
import { ErrorState, StateMessage } from '@/components/ui/StateMessage'
import type { Page } from '@/types/admin'

interface AdminListProps<Item> {
  query: { data?: Page<Item>; error: Error | null; refetch: () => unknown }
  empty: string
  onPage: (page: number) => void
  children: (item: Item) => ReactNode
}

/** One page of results, with every state a list can be in. */
export function AdminList<Item extends { id: string }>({
  query: { data, error, refetch },
  empty,
  onPage,
  children,
}: AdminListProps<Item>) {
  if (error) return <ErrorState error={error} onRetry={refetch} />
  if (!data) return <SkeletonList count={4} itemClassName="h-20" />
  if (data.items.length === 0 && data.page === 1) {
    return <StateMessage icon={SearchX} title="Nothing to show" body={empty} />
  }

  const { items, total, page, limit } = data
  const pages = Math.max(1, Math.ceil(total / limit))
  return (
    <>
      <p className="mb-3 text-sm font-semibold text-muted">
        {total.toLocaleString('en-IN')} in total
      </p>
      <ul className="divide-y divide-line rounded-card bg-white px-4 shadow-card sm:px-5">
        {items.map((item) => (
          <li key={item.id}>{children(item)}</li>
        ))}
      </ul>
      {(pages > 1 || page > 1) && (
        <nav aria-label="Pages" className="mt-4 flex items-center justify-between gap-3">
          <Button variant="secondary" disabled={page <= 1} onClick={() => onPage(page - 1)}>
            Previous
          </Button>
          <span className="text-sm text-muted">
            Page {page} of {pages}
          </span>
          <Button variant="secondary" disabled={page >= pages} onClick={() => onPage(page + 1)}>
            Next
          </Button>
        </nav>
      )}
    </>
  )
}

interface AdminRowProps {
  to: string
  title: string
  body: string
  badge?: ReactNode
}

export function AdminRow({ to, title, body, badge }: AdminRowProps) {
  return (
    <Link
      to={to}
      className="flex min-h-18 items-center gap-3 py-3 transition hover:text-primary-dark"
    >
      <span className="min-w-0 flex-1">
        <span className="block truncate font-bold">{title}</span>
        <span className="block text-sm wrap-anywhere text-muted">{body}</span>
      </span>
      {badge}
      <ChevronRight className="size-5 shrink-0 text-muted" aria-hidden />
    </Link>
  )
}
