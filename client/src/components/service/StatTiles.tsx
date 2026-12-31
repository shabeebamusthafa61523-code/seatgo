/** Numbers without a page of their own. For numbers that open a list, use StatGrid. */
export function StatTiles({ items }: { items: [label: string, value: string][] }) {
  return (
    <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      {items.map(([label, value]) => (
        <div
          key={label}
          className="flex flex-col-reverse justify-end rounded-card bg-white p-4 shadow-card"
        >
          <dt className="text-sm text-muted">{label}</dt>
          <dd className="text-xl font-extrabold tracking-tight wrap-anywhere">{value}</dd>
        </div>
      ))}
    </dl>
  )
}
