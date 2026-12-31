import { useState } from 'react'
import { ShieldCheck } from 'lucide-react'
import { useParams } from 'react-router-dom'
import { Notice } from '@/components/service/Notice'
import { QueryStates } from '@/components/service/QueryStates'
import { Button, ButtonLink } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { DetailList } from '@/components/ui/DetailList'
import { FieldMessage } from '@/components/ui/FieldMessage'
import { PageHeader } from '@/components/ui/PageHeader'
import { StateMessage } from '@/components/ui/StateMessage'
import { useNow } from '@/hooks/useNow'
import { useServiceAction, useServiceQuery } from '@/hooks/useService'
import { PageContainer } from '@/layouts/PageContainer'
import { formatRemaining } from '@/lib/dateTime'
import { formatRupees } from '@/lib/format'
import { renterApi } from '@/services/rental.api'
import type { PaymentDue } from '@/types/rental'

export function RentalPaymentPage() {
  const { code = '' } = useParams()
  const query = useServiceQuery(renterApi.booking, { code })
  return (
    <PageContainer>
      <PageHeader title="Payment" description={code} backTo={`/rental/bookings/${code}`} />
      <QueryStates query={query}>
        {({ due }) =>
          due ? (
            <Pay code={code} due={due} />
          ) : (
            <StateMessage icon={ShieldCheck} title="Nothing to pay" body="There is no open payment for this booking.">
              <ButtonLink to={`/rental/bookings/${code}`}>Open booking</ButtonLink>
            </StateMessage>
          )
        }
      </QueryStates>
    </PageContainer>
  )
}

function Pay({ code, due }: { code: string; due: PaymentDue }) {
  const pay = useServiceAction(renterApi.pay)
  const now = useNow()
  const [isStarting, setIsStarting] = useState(false)
  const [error, setError] = useState<string>()
  const left = due.expiresAt === undefined ? undefined : due.expiresAt - now
  const isLate = left !== undefined && left <= 0

  async function start() {
    setIsStarting(true)
    setError(undefined)
    try {
      const { checkoutUrl } = await pay({ code }, { paymentId: due.id })
      // Never hands the customer to an address that is not secure.
      if (new URL(checkoutUrl).protocol !== 'https:') throw new Error('The payment page is not secure')
      window.location.assign(checkoutUrl)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'The payment did not start')
      setIsStarting(false)
    }
  }

  return (
    <Card>
      <DetailList
        items={[
          [due.kind === 'extension' ? 'Extra time' : 'Rent', formatRupees(due.rent)],
          ['Deposit, given back after the trip', formatRupees(due.deposit)],
        ]}
      />
      <p className="mt-3 flex justify-between border-t border-line pt-3 text-lg font-extrabold">
        <span>To pay now</span>
        <span>{formatRupees(due.total)}</span>
      </p>
      <div className="my-4">
        {isLate ? (
          <Notice tone="danger">The time to pay is over. The vehicle may be gone. Please book again.</Notice>
        ) : (
          left !== undefined && (
            <p role="timer" className="font-semibold">
              Held for you for {formatRemaining(left)}
            </p>
          )
        )}
      </div>
      <FieldMessage error={error} />
      <Button className="w-full" loading={isStarting} disabled={isLate} onClick={() => void start()}>
        Pay {formatRupees(due.total)}
      </Button>
      <p className="mt-3 text-sm text-muted">
        You pay on the secure page of the payment provider. SeatGo never sees your card or UPI PIN.
      </p>
    </Card>
  )
}
