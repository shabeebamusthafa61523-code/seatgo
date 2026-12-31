import { useState } from 'react'
import { z } from 'zod'
import { QueryStates } from '@/components/service/QueryStates'
import { SchemaForm } from '@/components/service/SchemaForm'
import { StatTiles } from '@/components/service/StatTiles'
import { Card } from '@/components/ui/Card'
import { useServiceQuery } from '@/hooks/useService'
import { addDays, today } from '@/lib/date'
import { formatRupees } from '@/lib/format'
import { isoDate } from '@/lib/serviceSchemas'
import type { Endpoint } from '@/services/contract'
import type { ReportRow } from '@/types/service'

const periodSchema = z
  .object({ from: isoDate('Choose a day'), to: isoDate('Choose a day') })
  .refine(({ from, to }) => from <= to, { path: ['to'], message: 'Must not be before the first day' })

const UNITS: Record<ReportRow['unit'], (value: number) => string> = {
  count: (value) => value.toLocaleString('en-IN'),
  rupees: formatRupees,
  minutes: (value) => `${Math.round(value)} min`,
  percent: (value) => `${Math.round(value)}%`,
}

export function ReportCard({ endpoint }: { endpoint: Endpoint<ReportRow[], { from: string; to: string }> }) {
  const [period, setPeriod] = useState(() => ({ from: addDays(today(), -30), to: today() }))
  const query = useServiceQuery(endpoint, undefined, period)
  return (
    <Card title="Totals for a period">
      <SchemaForm
        fields={[
          { name: 'from', label: 'From', type: 'date', isHalf: true },
          { name: 'to', label: 'To', type: 'date', isHalf: true },
        ]}
        schema={periodSchema}
        defaults={period}
        submitLabel="Show"
        onSubmit={setPeriod}
      />
      <div className="mt-5">
        <QueryStates query={query}>
          {(rows) =>
            rows.length === 0 ? (
              <p className="text-sm text-muted">Nothing happened in this period.</p>
            ) : (
              <StatTiles items={rows.map(({ label, value, unit }) => [label, UNITS[unit](value)])} />
            )
          }
        </QueryStates>
      </div>
    </Card>
  )
}
