import { Link, useParams } from 'react-router-dom'
import { SearchField } from '@/components/admin/SearchField'
import { BookingSummary } from '@/components/rental/BookingSummary'
import { ClaimDetails } from '@/components/rental/ClaimDetails'
import { ConditionCard } from '@/components/rental/ConditionCard'
import { PaymentTable } from '@/components/rental/PaymentTable'
import { RentalBadge } from '@/components/rental/RentalBadge'
import { ActionForm } from '@/components/service/ActionForm'
import { CaseBadge } from '@/components/service/badges'
import { FilterSelect } from '@/components/service/FilterSelect'
import { PagedTable } from '@/components/service/PagedTable'
import { PersonCard } from '@/components/service/PersonCard'
import { PriceBreakdown } from '@/components/service/PriceBreakdown'
import { QueryStates } from '@/components/service/QueryStates'
import { StatusTimeline } from '@/components/service/StatusTimeline'
import { Card } from '@/components/ui/Card'
import { DetailList } from '@/components/ui/DetailList'
import { PageHeader } from '@/components/ui/PageHeader'
import { Section } from '@/components/ui/Section'
import { useListParams } from '@/hooks/useAdmin'
import { useServiceAction, useServiceQuery } from '@/hooks/useService'
import { PageContainer } from '@/layouts/PageContainer'
import { formatRupees } from '@/lib/format'
import { formatDateTime } from '@/lib/goods'
import {
  CLAIM_STATES,
  DEPOSIT_STATES,
  isRentalOver,
  PAYMENT_STATES,
  REFUND_STATES,
  RENTAL_LABELS,
  RENTAL_TOPICS,
} from '@/lib/rental'
import { claimDecisionSchema } from '@/lib/rentalSchemas'
import { REASON, reasonSchema } from '@/lib/serviceSchemas'
import { callEndpoint } from '@/services/contract'
import { rentalAdminApi } from '@/services/rental.api'
import type { OperatorBooking } from '@/types/rental'

const LINK = 'font-bold text-primary-dark hover:underline'
const toOptions = (labels: Record<string, string>) => [
  { value: '', label: 'All' },
  ...Object.entries(labels).map(([value, label]) => ({ value, label })),
]

export function RentalAdminBookingsPage() {
  const params = useListParams()
  const status = params.get('status')
  const search = params.get('search')
  const query = useServiceQuery(rentalAdminApi.bookings, undefined, { page: params.page, status, search })
  return (
    <PageContainer wide>
      <PageHeader title="Rental bookings" backTo="/admin/rentals" />
      <div className="mb-4 max-w-xl">
        <SearchField key={search} label="Code, customer or operator" placeholder="For example, SRABC234" value={search} onSearch={(value) => params.set({ search: value })} />
      </div>
      <FilterSelect label="Status" options={toOptions(RENTAL_LABELS)} value={status} onChange={(value) => params.set({ status: value })} />
      <PagedTable
        query={query}
        caption="Rental bookings"
        empty="No bookings match."
        onPage={(page) => params.set({ page: String(page) })}
        columns={[
          { label: 'Booking', render: ({ id, vehicleName }) => <Link to={`/admin/rentals/bookings/${id}`} className={LINK}>{vehicleName}, {id}</Link> },
          { label: 'Status', render: ({ status: bookingStatus }) => <RentalBadge status={bookingStatus} /> },
          { label: 'Customer', render: ({ customerName }) => customerName },
          { label: 'Operator', render: ({ operatorName }) => operatorName },
          { label: 'Starts', render: ({ startsAt }) => formatDateTime(startsAt) },
          { label: 'Ends', render: ({ endsAt }) => formatDateTime(endsAt) },
          { label: 'Payment', render: ({ paymentStatus }) => PAYMENT_STATES[paymentStatus] },
          { label: 'Total', isNumber: true, render: ({ total }) => formatRupees(total) },
        ]}
      />
    </PageContainer>
  )
}

export function RentalAdminBookingPage() {
  const { code = '' } = useParams()
  const query = useServiceQuery(rentalAdminApi.booking, { code })
  return (
    <PageContainer>
      <PageHeader title="Rental booking" description={code} backTo="/admin/rentals/bookings" />
      <QueryStates query={query}>{(booking) => <Details booking={booking} />}</QueryStates>
    </PageContainer>
  )
}

function Details({ booking }: { booking: OperatorBooking }) {
  const { id: code, status, condition, claims, extensions, complaints, deposit, refund, operator } = booking
  const cancel = useServiceAction(rentalAdminApi.cancelBooking)
  const decideClaim = useServiceAction(rentalAdminApi.decideClaim)
  const getUrl = async (id: string) => (await callEndpoint(rentalAdminApi.file, { code, id })).url
  return (
    <div className="space-y-4">
      <Card title={booking.vehicle.name} action={<RentalBadge status={status} />}>
        <BookingSummary booking={booking} />
        {booking.cancelReason && <p className="mt-2 text-sm">Reason: {booking.cancelReason}</p>}
      </Card>
      {claims.length > 0 && (
        <Card title="Damage claims">
          <p className="mb-3 text-sm text-muted">Compare the reports and photos from pickup and return below.</p>
          {claims.map((claim) => (
            <ClaimDetails key={claim.id} claim={claim} getUrl={getUrl}>
              {(claim.status === 'contested' || claim.status === 'submitted') && (
                <ActionForm
                  className="mt-3 w-full"
                  label="Decide this claim"
                  title="Decide this claim"
                  body={`Asked for ${formatRupees(claim.amount)}. The deposit is ${formatRupees(deposit.amount)}. Both sides see your reason.`}
                  confirmLabel="Save decision"
                  doneMessage="Decision saved"
                  fields={[
                    { name: 'amount', label: 'Keep from the deposit, in ₹', type: 'number', hint: 'Enter 0 to reject the claim' },
                    { name: 'reason', label: 'Reason', type: 'textarea', maxLength: 1000 },
                  ]}
                  schema={claimDecisionSchema.refine(({ amount }) => amount <= claim.amount && amount <= deposit.amount, {
                    path: ['amount'],
                    message: 'Must not be more than the claim or the deposit',
                  })}
                  onSubmit={(values) => decideClaim({ id: claim.id }, values)}
                />
              )}
            </ClaimDetails>
          ))}
        </Card>
      )}
      {condition.pickup && <ConditionCard title="Condition at pickup" report={condition.pickup} getUrl={getUrl} />}
      {condition.return && <ConditionCard title="Condition at return" report={condition.return} getUrl={getUrl} />}
      <Card title="Customer">
        <PersonCard person={{ id: code, ...booking.customer }} details={booking.customer.email} />
      </Card>
      <Card title="Operator" action={<Link to={`/admin/rentals/operators/${operator.id}`} className={LINK}>Open operator</Link>}>
        <PersonCard person={operator} />
      </Card>
      <Card title="Price and deposit">
        <PriceBreakdown price={booking.price} />
        <div className="mt-3">
          <DetailList
            items={[
              ['Deposit', `${formatRupees(deposit.amount)}, ${DEPOSIT_STATES[deposit.status].toLowerCase()}`],
              ['Refund', refund ? `${formatRupees(refund.amount)}, ${REFUND_STATES[refund.status].toLowerCase()}` : 'None'],
            ]}
          />
        </div>
      </Card>
      <Section title="Payments">
        <PaymentTable payments={booking.payments} />
      </Section>
      {extensions.length > 0 && (
        <Card title="Extensions">
          {extensions.map(({ id, endsAt, status: extensionStatus, price }) => (
            <p key={id} className="py-1">
              Until {formatDateTime(endsAt)}: {extensionStatus}
              {price && `, ${formatRupees(price.total)}`}
            </p>
          ))}
        </Card>
      )}
      {complaints.length > 0 && (
        <Card title="Complaints">
          {complaints.map(({ id, category, description, status: caseStatus }) => (
            <div key={id} className="py-2">
              <CaseBadge status={caseStatus} />
              <p className="mt-1 wrap-break-word">
                {RENTAL_TOPICS[category as keyof typeof RENTAL_TOPICS] ?? category}: {description}
              </p>
            </div>
          ))}
          <Link to="/admin/rentals/complaints" className={LINK}>
            Answer complaints
          </Link>
        </Card>
      )}
      <Card title="History">
        <StatusTimeline history={booking.history} labels={RENTAL_LABELS} />
      </Card>
      {!isRentalOver(status) && ['pending_payment', 'pending_approval', 'confirmed'].includes(status) && (
        <ActionForm
          variant="danger"
          className="w-full"
          label="Cancel booking"
          title="Cancel this booking?"
          body="The customer gets everything back. Both sides see your reason."
          confirmLabel="Cancel booking"
          doneMessage="Booking cancelled"
          fields={REASON}
          schema={reasonSchema}
          onSubmit={(values) => cancel({ code }, values)}
        />
      )}
    </div>
  )
}

export function RentalAdminClaimsPage() {
  const params = useListParams()
  const status = params.get('status') ?? 'contested'
  const query = useServiceQuery(rentalAdminApi.claims, undefined, { page: params.page, status })
  return (
    <PageContainer wide>
      <PageHeader title="Damage claims" backTo="/admin/rentals" />
      <FilterSelect label="Status" options={toOptions(CLAIM_STATES).slice(1)} value={status} onChange={(value) => params.set({ status: value })} />
      <PagedTable
        query={query}
        caption="Damage claims"
        empty="No claims are in this state."
        onPage={(page) => params.set({ page: String(page) })}
        columns={[
          { label: 'Booking', render: ({ bookingId }) => <Link to={`/admin/rentals/bookings/${bookingId}`} className={LINK}>{bookingId}</Link> },
          { label: 'Operator', render: ({ operatorName }) => operatorName },
          { label: 'Customer', render: ({ customerName }) => customerName },
          { label: 'State', render: ({ status: claimStatus }) => CLAIM_STATES[claimStatus] },
          { label: 'Sent', render: ({ createdAt }) => formatDateTime(createdAt) },
          { label: 'Amount', isNumber: true, render: ({ amount }) => formatRupees(amount) },
        ]}
      />
    </PageContainer>
  )
}
