export function DetailList({ items }: { items: [label: string, value: string][] }) {
  return (
    <dl className="space-y-2.5 text-[15px]">
      {items.map(([label, value]) => (
        <div key={label} className="flex justify-between gap-4">
          <dt className="shrink-0 text-muted">{label}</dt>
          <dd className="min-w-0 text-right font-semibold wrap-break-word">{value}</dd>
        </div>
      ))}
    </dl>
  )
}
