import { Link } from 'react-router-dom'
import { AdminComplaints } from '@/components/service/AdminComplaints'
import { AuditList } from '@/components/service/AuditList'
import { DecisionButtons } from '@/components/service/DecisionButtons'
import { FilterSelect } from '@/components/service/FilterSelect'
import { PagedTable } from '@/components/service/PagedTable'
import { PageHeader } from '@/components/ui/PageHeader'
import { useListParams } from '@/hooks/useAdmin'
import { useServiceAction, useServiceQuery } from '@/hooks/useService'
import { PageContainer } from '@/layouts/PageContainer'
import { formatRupees } from '@/lib/format'
import { formatDateTime } from '@/lib/goods'
import { PAYMENT_KINDS, PAYMENT_STATES, REFUND_STATES, RENTAL_TOPICS } from '@/lib/rental'
import { rentalAdminApi } from '@/services/rental.api'

const BACK = '/admin/rentals'
const BookingLink = ({ id }: { id: string }) => (
  <Link to={`${BACK}/bookings/${id}`} className="font-bold text-primary-dark hover:underline">
    {id}
  </Link>
)
const toOptions = (labels: Record<string, string>) => [
  { value: '', label: 'All' },
  ...Object.entries(labels).map(([value, label]) => ({ value, label })),
]

export function RentalAdminPaymentsPage() {
  const params = useListParams()
  const status = params.get('status')
  const query = useServiceQuery(rentalAdminApi.payments, undefined, { page: params.page, status })
  return (
    <PageContainer wide>
      <PageHeader title="Payments and deposits" backTo={BACK} />
      <FilterSelect label="Status" options={toOptions(PAYMENT_STATES)} value={status} onChange={(value) => params.set({ status: value })} />
      <PagedTable
        query={query}
        caption="Payments and deposits"
        empty="No payments match."
        onPage={(page) => params.set({ page: String(page) })}
        columns={[
          { label: 'Booking', render: ({ bookingId }) => <BookingLink id={bookingId} /> },
          { label: 'For', render: ({ kind }) => PAYMENT_KINDS[kind] },
          { label: 'Customer', render: ({ customerName }) => customerName },
          { label: 'State', render: ({ status: state }) => PAYMENT_STATES[state] },
          { label: 'Date', render: ({ createdAt }) => formatDateTime(createdAt) },
          { label: 'Amount', isNumber: true, render: ({ amount }) => formatRupees(amount) },
        ]}
      />
    </PageContainer>
  )
}

export function RentalAdminRefundsPage() {
  const params = useListParams()
  const status = params.get('status') ?? 'requested'
  const query = useServiceQuery(rentalAdminApi.refunds, undefined, { page: params.page, status })
  const decide = useServiceAction(rentalAdminApi.decideRefund)
  return (
    <PageContainer wide>
      <PageHeader title="Refunds" backTo={BACK} />
      <FilterSelect label="Status" options={toOptions(REFUND_STATES).slice(1)} value={status} onChange={(value) => params.set({ status: value })} />
      <PagedTable
        query={query}
        caption="Refunds"
        empty="No refunds are in this state."
        onPage={(page) => params.set({ page: String(page) })}
        columns={[
          { label: 'Booking', render: ({ bookingId }) => <BookingLink id={bookingId} /> },
          { label: 'Customer', render: ({ customerName }) => customerName },
          { label: 'Reason', render: ({ reason }) => reason },
          { label: 'Date', render: ({ createdAt }) => formatDateTime(createdAt) },
          { label: 'Amount', isNumber: true, render: ({ amount }) => formatRupees(amount) },
          {
            label: 'Decision',
            render: ({ id, status: state }) =>
              state === 'requested' ? (
                <DecisionButtons
                  subject="refund"
                  onApprove={() => decide({ id }, { status: 'approved' })}
                  onReject={(reason) => decide({ id }, { status: 'rejected', reason })}
                />
              ) : (
                REFUND_STATES[state]
              ),
          },
        ]}
      />
    </PageContainer>
  )
}

export const RentalAdminComplaintsPage = () => (
  <PageContainer>
    <PageHeader title="Rental complaints" backTo={BACK} />
    <AdminComplaints
      list={rentalAdminApi.complaints}
      update={rentalAdminApi.updateComplaint}
      categories={RENTAL_TOPICS}
      bookingPath={`${BACK}/bookings`}
    />
  </PageContainer>
)

export const RentalAdminActivityPage = () => (
  <PageContainer>
    <PageHeader title="Rental activity" backTo={BACK} />
    <AuditList endpoint={rentalAdminApi.audit} />
  </PageContainer>
)
