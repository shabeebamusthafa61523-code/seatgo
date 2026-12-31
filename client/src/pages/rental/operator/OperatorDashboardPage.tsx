import { PaymentTable } from '@/components/rental/PaymentTable'
import { Notice } from '@/components/service/Notice'
import { QueryStates } from '@/components/service/QueryStates'
import { StatTiles } from '@/components/service/StatTiles'
import { ButtonLink } from '@/components/ui/Button'
import { PageHeader } from '@/components/ui/PageHeader'
import { Section } from '@/components/ui/Section'
import { useServiceQuery } from '@/hooks/useService'
import { PageContainer } from '@/layouts/PageContainer'
import { formatRupees } from '@/lib/format'
import { OperatorGate } from '@/pages/rental/operator/OperatorGate'
import { operatorApi } from '@/services/rental.api'
import type { RentalOperator } from '@/types/rental'

export const OperatorDashboardPage = () => (
  <OperatorGate>{(operator) => <Dashboard operator={operator} />}</OperatorGate>
)

function Dashboard({ operator }: { operator: RentalOperator }) {
  const finance = useServiceQuery(operatorApi.finance)
  const requests = useServiceQuery(operatorApi.bookings, undefined, { page: 1, status: 'requests' })
  const waiting = requests.data?.total ?? 0
  return (
    <div className="space-y-5">
      <PageHeader title="Rental business" description={operator.businessName ?? operator.contactName} />
      {operator.isSuspended && <Notice tone="danger">SeatGo has suspended you from rentals. {operator.suspensionReason}</Notice>}
      {operator.status !== 'verified' && (
        <Notice tone="warning">
          <p>
            {operator.status === 'pending'
              ? 'SeatGo is checking your registration. Customers see your vehicles after that.'
              : 'Send your documents, so that customers can see your vehicles.'}
          </p>
          <ButtonLink to="/rental/operator/verification" variant="accent" className="mt-3">
            See verification
          </ButtonLink>
        </Notice>
      )}
      {waiting > 0 && (
        <ButtonLink to="/rental/operator/bookings?status=requests" className="w-full">
          {waiting} booking request{waiting === 1 ? '' : 's'} to answer
        </ButtonLink>
      )}
      <QueryStates query={finance}>
        {(data) => (
          <StatTiles
            items={[
              ['Bookings', data.bookings.toLocaleString('en-IN')],
              ['Completed', data.completed.toLocaleString('en-IN')],
              ['Earned', formatRupees(data.earnings)],
              ['To be paid out', formatRupees(data.pendingSettlement)],
            ]}
          />
        )}
      </QueryStates>
      <div className="grid gap-3 sm:grid-cols-2">
        <ButtonLink to="/rental/operator/vehicles" variant="secondary">
          My vehicles
        </ButtonLink>
        <ButtonLink to="/rental/operator/calendar" variant="secondary">
          Calendar
        </ButtonLink>
      </div>
    </div>
  )
}

export function OperatorFinancePage() {
  const query = useServiceQuery(operatorApi.finance)
  return (
    <PageContainer>
      <PageHeader title="Money" backTo="/rental/operator" />
      <QueryStates query={query}>
        {(data) => (
          <div className="space-y-6">
            <StatTiles
              items={[
                ['Bookings', data.bookings.toLocaleString('en-IN')],
                ['Completed', data.completed.toLocaleString('en-IN')],
                ['Earned', formatRupees(data.earnings)],
                ['To be paid out', formatRupees(data.pendingSettlement)],
                ['Deposits held', formatRupees(data.depositsHeld)],
                ['Refunds', formatRupees(data.refunds)],
                ['Kept for damage', formatRupees(data.damageClaims)],
              ]}
            />
            <Section title="Transactions">
              <PaymentTable payments={data.transactions} caption="Transactions" />
            </Section>
          </div>
        )}
      </QueryStates>
    </PageContainer>
  )
}
