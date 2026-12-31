import type { ReactNode } from 'react'

export interface Column<Row> {
  label: string
  render: (row: Row) => ReactNode
  isNumber?: boolean
}

interface DataTableProps<Row> {
  caption: string
  columns: Column<Row>[]
  rows: Row[]
  getKey: (row: Row) => string
  empty: string
}

/** A table on wide screens and a list of cards on phones. The first column is the title. */
export function DataTable<Row>({ caption, columns, rows, getKey, empty }: DataTableProps<Row>) {
  if (rows.length === 0) {
    return <p className="rounded-card bg-white p-5 text-sm text-muted shadow-card">{empty}</p>
  }
  const [title, ...rest] = columns
  return (
    <>
      <ul aria-label={caption} className="space-y-3 md:hidden">
        {rows.map((row) => (
          <li key={getKey(row)} className="rounded-card bg-white p-4 shadow-card">
            <div className="font-bold">{title?.render(row)}</div>
            <dl className="mt-2 space-y-1.5 text-sm">
              {rest.map(({ label, render }) => (
                <div key={label} className="flex justify-between gap-4">
                  <dt className="shrink-0 text-muted">{label}</dt>
                  <dd className="min-w-0 text-right font-semibold wrap-anywhere">{render(row)}</dd>
                </div>
              ))}
            </dl>
          </li>
        ))}
      </ul>
      <div className="hidden overflow-x-auto rounded-card bg-white shadow-card md:block">
        <table className="w-full text-left text-sm">
          <caption className="sr-only">{caption}</caption>
          <thead>
            <tr className="border-b border-line text-muted">
              {columns.map(({ label, isNumber }) => (
                <th key={label} scope="col" className={`px-4 py-3 font-semibold ${isNumber ? 'text-right' : ''}`}>
                  {label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {rows.map((row) => (
              <tr key={getKey(row)}>
                {columns.map(({ label, render, isNumber }) => (
                  <td key={label} className={`px-4 py-3 align-top ${isNumber ? 'text-right tabular-nums' : ''}`}>
                    {render(row)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  )
}
