import { DataTable } from '@/components/service/DataTable'
import { formatRupees } from '@/lib/format'
import { formatDateTime } from '@/lib/goods'
import { PAYMENT_KINDS, PAYMENT_STATES } from '@/lib/rental'
import type { PaymentRecord } from '@/types/rental'

export function PaymentTable({ payments, caption = 'Payments' }: { payments: (PaymentRecord & { bookingId?: string })[]; caption?: string }) {
  return (
    <DataTable
      caption={caption}
      rows={payments}
      getKey={({ id }) => id}
      empty="No payments yet."
      columns={[
        { label: 'For', render: ({ kind, bookingId }) => [PAYMENT_KINDS[kind], bookingId].filter(Boolean).join(', ') },
        { label: 'State', render: ({ status }) => PAYMENT_STATES[status] },
        { label: 'Date', render: ({ createdAt }) => formatDateTime(createdAt) },
        { label: 'Amount', isNumber: true, render: ({ amount }) => formatRupees(amount) },
      ]}
    />
  )
}
