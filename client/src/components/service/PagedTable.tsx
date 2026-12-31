import { DataTable, type Column } from '@/components/service/DataTable'
import { QueryStates } from '@/components/service/QueryStates'
import { Button } from '@/components/ui/Button'
import type { Page } from '@/types/admin'

interface PagedTableProps<Row> {
  query: { data?: Page<Row>; error: Error | null; refetch: () => unknown }
  caption: string
  columns: Column<Row>[]
  empty: string
  onPage: (page: number) => void
}

export function PagedTable<Row extends { id: string }>({ query, onPage, ...table }: PagedTableProps<Row>) {
  return (
    <QueryStates query={query}>
      {({ items, total, page, limit }) => {
        const pages = Math.max(1, Math.ceil(total / limit))
        return (
          <>
            <DataTable rows={items} getKey={({ id }) => id} {...table} />
            {pages > 1 && (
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
      }}
    </QueryStates>
  )
}
