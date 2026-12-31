import { Link } from 'react-router-dom'

export type Stat = [label: string, value: number, to: string]

/** Numbers that each open the list behind them. */
export function StatGrid({ stats }: { stats: Stat[] }) {
  return (
    <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
      {stats.map(([label, value, to]) => (
        <div
          key={label}
          className="relative flex flex-col-reverse justify-end rounded-card bg-white p-4 shadow-card transition hover:shadow-raised"
        >
          <dt className="text-sm text-muted">
            <Link to={to} className="after:absolute after:inset-0">
              {label}
            </Link>
          </dt>
          <dd className="text-2xl font-extrabold tracking-tight">{(value ?? 0).toLocaleString('en-IN')}</dd>
        </div>
      ))}
    </dl>
  )
}
