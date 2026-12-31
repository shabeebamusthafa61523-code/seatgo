import { useState } from 'react'
import { useParams } from 'react-router-dom'
import { z } from 'zod'
import { BookingSummary } from '@/components/rental/BookingSummary'
import { ClaimDetails } from '@/components/rental/ClaimDetails'
import { ConditionCard } from '@/components/rental/ConditionCard'
import { PaymentTable } from '@/components/rental/PaymentTable'
import { RentalBadge } from '@/components/rental/RentalBadge'
import { ActionForm } from '@/components/service/ActionForm'
import { Notice } from '@/components/service/Notice'
import { PersonCard } from '@/components/service/PersonCard'
import { PriceBreakdown } from '@/components/service/PriceBreakdown'
import { QueryStates } from '@/components/service/QueryStates'
import { ReviewAction } from '@/components/service/ReviewAction'
import { SchemaForm } from '@/components/service/SchemaForm'
import { ServiceCases } from '@/components/service/ServiceCases'
import { StatusTimeline } from '@/components/service/StatusTimeline'
import { Button, ButtonLink } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { DetailList } from '@/components/ui/DetailList'
import { PageHeader } from '@/components/ui/PageHeader'
import { Section } from '@/components/ui/Section'
import { Sheet } from '@/components/ui/Sheet'
import { useServiceAction, useServiceQuery } from '@/hooks/useService'
import { PageContainer } from '@/layouts/PageContainer'
import { formatRupees } from '@/lib/format'
import { formatDateTime } from '@/lib/goods'
import {
  DEPOSIT_STATES,
  isRentalOver,
  REFUND_STATES,
  RENTAL_HELP,
  RENTAL_LABELS,
  RENTAL_TOPICS,
} from '@/lib/rental'
import { answerSchema, extensionSchema, objectionSchema } from '@/lib/rentalSchemas'
import { optionalText } from '@/lib/serviceSchemas'
import { callEndpoint } from '@/services/contract'
import { renterApi } from '@/services/rental.api'
import { useUiStore } from '@/stores/ui.store'
import type { ConditionStage, RentalBooking } from '@/types/rental'

const STAGES: [ConditionStage, string][] = [
  ['pickup', 'Condition at pickup'],
  ['return', 'Condition at return'],
]

export function RentalBookingPage() {
  const { code = '' } = useParams()
  const query = useServiceQuery(renterApi.booking, { code }, undefined, {
    refreshMs: (data) => (data && isRentalOver(data.status) ? false : 30_000),
  })
  return (
    <PageContainer>
      <PageHeader title="Your rental" description={code} backTo="/rental/bookings" />
      <QueryStates query={query}>{(booking) => <Details booking={booking} />}</QueryStates>
    </PageContainer>
  )
}

function Details({ booking }: { booking: RentalBooking }) {
  const { id: code, status, operator, vehicle, price, deposit, due, refund, claims, extensions, reviewed } = booking
  const cancel = useServiceAction(renterApi.cancel)
  const answerCondition = useServiceAction(renterApi.answerCondition)
  const answerClaim = useServiceAction(renterApi.answerClaim)
  const reviewOperator = useServiceAction(renterApi.reviewOperator)
  const reviewVehicle = useServiceAction(renterApi.reviewVehicle)
  const complain = useServiceAction(renterApi.complain)
  const getUrl = async (id: string) => (await callEndpoint(renterApi.file, { code, id })).url
  const isOnTrip = status === 'handed_over' || status === 'overdue'
  const hasOpenExtension = extensions.some((extension) => ['requested', 'approved'].includes(extension.status))

  return (
    <div className="space-y-4">
      <Card title={vehicle.name} action={<RentalBadge status={status} />}>
        <p role="status">{RENTAL_HELP[status]}</p>
        {booking.cancelReason && <p className="mt-2 text-sm">Reason: {booking.cancelReason}</p>}
        {due && (
          <ButtonLink to={`/rental/bookings/${code}/pay`} className="mt-4 w-full">
            Pay {formatRupees(due.total)}
          </ButtonLink>
        )}
      </Card>
      {claims.map((claim) => (
        <Card key={claim.id} title="Damage claim" className={claim.status === 'submitted' ? 'border-2 border-accent' : ''}>
          <ClaimDetails claim={claim} getUrl={getUrl}>
            {claim.status === 'submitted' && (
              <div className="mt-3 grid grid-cols-2 gap-3">
                <ActionForm
                  variant="secondary"
                  label="I do not agree"
                  title="Contest this claim"
                  body="SeatGo looks at the photos from both sides and decides."
                  confirmLabel="Send to SeatGo"
                  doneMessage="SeatGo will decide"
                  fields={[{ name: 'response', label: 'What is not right?', type: 'textarea', maxLength: 1000 }]}
                  schema={answerSchema}
                  onSubmit={({ response }) => answerClaim({ code, id: claim.id }, { isAccepted: false, response })}
                />
                <ActionForm
                  label="Accept"
                  title={`Accept ${formatRupees(claim.amount)}?`}
                  body="This amount is taken from your deposit."
                  confirmLabel="Accept claim"
                  doneMessage="Claim accepted"
                  onSubmit={() => answerClaim({ code, id: claim.id }, { isAccepted: true })}
                />
              </div>
            )}
          </ClaimDetails>
        </Card>
      ))}
      {STAGES.map(([stage, title]) => {
        const report = booking.condition[stage]
        return (
          report && (
            <ConditionCard key={stage} title={title} report={report} getUrl={getUrl}>
              {!report.customerAnswer && (
                <div className="mt-3 grid grid-cols-2 gap-3">
                  <ActionForm
                    variant="secondary"
                    label="Something is wrong"
                    title="What is not right?"
                    confirmLabel="Save"
                    doneMessage="Your objection is saved"
                    fields={[{ name: 'comment', label: 'What is not right?', type: 'textarea', maxLength: 1000 }]}
                    schema={objectionSchema}
                    onSubmit={({ comment }) => answerCondition({ code, stage }, { isAgreed: false, comment })}
                  />
                  <ActionForm
                    label="This is right"
                    title="Agree with this report?"
                    body="Walk around the vehicle first. The report counts if there is a question about damage later."
                    confirmLabel="I agree"
                    doneMessage="Report confirmed"
                    onSubmit={() => answerCondition({ code, stage }, { isAgreed: true })}
                  />
                </div>
              )}
            </ConditionCard>
          )
        )
      })}
      <Card title="Trip">
        <BookingSummary booking={booking} />
      </Card>
      {(isOnTrip || status === 'confirmed' || extensions.length > 0) && (
        <Card title="More time">
          <ul className="mb-3 space-y-2">
            {extensions.map((extension) => (
              <li key={extension.id} className="flex justify-between gap-3 text-[15px]">
                <span>Until {formatDateTime(extension.endsAt)}</span>
                <strong className="first-letter:uppercase">{extension.status}</strong>
              </li>
            ))}
          </ul>
          {(isOnTrip || status === 'confirmed') && !hasOpenExtension && <ExtendButton booking={booking} />}
        </Card>
      )}
      <Card title="Operator">
        <PersonCard person={operator} />
      </Card>
      <Card title="Price">
        <PriceBreakdown price={price} />
        <div className="mt-3 border-t border-line pt-3">
          <DetailList
            items={[
              ['Deposit', `${formatRupees(deposit.amount)}, ${DEPOSIT_STATES[deposit.status].toLowerCase()}`],
              ...(refund
                ? [['Refund', `${formatRupees(refund.amount)}, ${REFUND_STATES[refund.status].toLowerCase()}`] as [string, string]]
                : []),
            ]}
          />
        </div>
      </Card>
      <Section title="Payments">
        <PaymentTable payments={booking.payments} />
      </Section>
      <Card title="Progress">
        <StatusTimeline history={booking.history} labels={RENTAL_LABELS} />
      </Card>
      {status === 'closed' && (
        <div className="grid gap-3 sm:grid-cols-2">
          {!reviewed.operator && <ReviewAction subject={operator.name} onSend={(input) => reviewOperator({ code }, input)} />}
          {!reviewed.vehicle && <ReviewAction subject={vehicle.name} onSend={(input) => reviewVehicle({ code }, input)} />}
        </div>
      )}
      <Card title="Problems">
        <ServiceCases complaints={booking.complaints} categories={RENTAL_TOPICS} onSend={(input) => complain({ code }, input)} />
      </Card>
      {booking.cancellation.isAllowed && (
        <ActionForm
          variant="danger"
          className="w-full"
          label="Cancel booking"
          title="Cancel this booking?"
          body={
            booking.cancellation.charge > 0
              ? `Cancelling now costs ${formatRupees(booking.cancellation.charge)}. You get the rest and the deposit back.`
              : (booking.cancellation.note ?? 'You get everything back.')
          }
          confirmLabel="Cancel booking"
          doneMessage="Booking cancelled"
          fields={[{ name: 'reason', label: 'Reason (optional)', type: 'textarea', maxLength: 300 }]}
          schema={z.object({ reason: optionalText() })}
          onSubmit={(values) => cancel({ code }, values)}
        />
      )}
    </div>
  )
}

/** First asks whether the time is free and what it costs, then sends the request. */
function ExtendButton({ booking: { id: code, endsAt } }: { booking: RentalBooking }) {
  const [isOpen, setIsOpen] = useState(false)
  const [wanted, setWanted] = useState<number>()
  const [isSending, setIsSending] = useState(false)
  const showToast = useUiStore((state) => state.showToast)
  const extend = useServiceAction(renterApi.extend)
  const check = useServiceQuery(renterApi.checkExtension, { code }, { endsAt: wanted ?? 0 }, { enabled: wanted !== undefined })

  async function send() {
    if (wanted === undefined) return
    setIsSending(true)
    try {
      await extend({ code }, { endsAt: wanted })
      setIsOpen(false)
      showToast('Request sent to the operator')
    } catch (error) {
      showToast(error instanceof Error ? error.message : 'Could not send this')
    } finally {
      setIsSending(false)
    }
  }

  return (
    <>
      <Button variant="secondary" className="w-full" onClick={() => setIsOpen(true)}>
        Ask for more time
      </Button>
      <Sheet open={isOpen} onClose={() => setIsOpen(false)} title="Ask for more time">
        <p className="mb-4 text-muted">Your return is {formatDateTime(endsAt)}.</p>
        <SchemaForm
          fields={[{ name: 'endsAt', label: 'New return', type: 'datetime' }]}
          schema={extensionSchema.refine((values) => values.endsAt > endsAt, {
            path: ['endsAt'],
            message: 'Must be later than your return now',
          })}
          submitLabel="Check price"
          onSubmit={(values) => setWanted(values.endsAt)}
        />
        {wanted !== undefined && (
          <div className="mt-5 border-t border-line pt-4">
            <QueryStates query={check}>
              {({ isAvailable, price }) =>
                isAvailable ? (
                  <>
                    {price && <PriceBreakdown price={price} />}
                    <p className="my-3 text-sm text-muted">You pay only after the operator has agreed.</p>
                    <Button className="w-full" loading={isSending} disabled={check.isPlaceholderData} onClick={() => void send()}>
                      Send request
                    </Button>
                  </>
                ) : (
                  <Notice tone="warning">The vehicle is booked by someone else then. Choose an earlier time.</Notice>
                )
              }
            </QueryStates>
          </div>
        )}
      </Sheet>
    </>
  )
}
