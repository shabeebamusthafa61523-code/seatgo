import { useParams } from 'react-router-dom'
import { AdminList, AdminRow } from '@/components/admin/AdminList'
import { BookingSummary } from '@/components/rental/BookingSummary'
import { ClaimDetails } from '@/components/rental/ClaimDetails'
import { ConditionCard } from '@/components/rental/ConditionCard'
import { PaymentTable } from '@/components/rental/PaymentTable'
import { RentalBadge } from '@/components/rental/RentalBadge'
import { ActionForm } from '@/components/service/ActionForm'
import { ReviewBadge } from '@/components/service/badges'
import { Notice } from '@/components/service/Notice'
import { PersonCard } from '@/components/service/PersonCard'
import { PhotoUploader } from '@/components/service/PhotoUploader'
import { PriceBreakdown } from '@/components/service/PriceBreakdown'
import { QueryStates } from '@/components/service/QueryStates'
import { StatusTimeline } from '@/components/service/StatusTimeline'
import { Card } from '@/components/ui/Card'
import { PageHeader } from '@/components/ui/PageHeader'
import { Section } from '@/components/ui/Section'
import { SegmentedControl } from '@/components/ui/SegmentedControl'
import { useListParams } from '@/hooks/useAdmin'
import { usePhotos } from '@/hooks/usePhotos'
import { useServiceAction, useServiceQuery } from '@/hooks/useService'
import { PageContainer } from '@/layouts/PageContainer'
import { formatRupees } from '@/lib/format'
import { formatDateTime } from '@/lib/goods'
import { DEPOSIT_STATES, isRentalOver, RENTAL_LABELS } from '@/lib/rental'
import {
  APPROVE_FIELDS,
  approveSchema,
  CLAIM_FIELDS,
  claimSchema,
  CONDITION_FIELDS,
  conditionSchema,
} from '@/lib/rentalSchemas'
import { REASON, reasonSchema } from '@/lib/serviceSchemas'
import { callEndpoint } from '@/services/contract'
import { operatorApi } from '@/services/rental.api'
import type { ConditionStage, OperatorBooking } from '@/types/rental'

const TABS = [
  { value: 'requests', label: 'Requests' },
  { value: 'upcoming', label: 'Upcoming' },
  { value: 'active', label: 'Active' },
  { value: 'past', label: 'Past' },
]

export function OperatorBookingsPage() {
  const params = useListParams()
  const status = params.get('status') ?? 'requests'
  const query = useServiceQuery(operatorApi.bookings, undefined, { page: params.page, status })
  return (
    <PageContainer>
      <PageHeader title="Bookings" backTo="/rental/operator" />
      <div className="mb-4">
        <SegmentedControl label="Bookings" options={TABS} value={status} onChange={(value) => params.set({ status: value })} />
      </div>
      <AdminList query={query} empty="No bookings here." onPage={(page) => params.set({ page: String(page) })}>
        {({ id, vehicle, customer, startsAt, status: bookingStatus }) => (
          <AdminRow
            to={`/rental/operator/bookings/${id}`}
            title={`${vehicle.name}, ${customer.name}`}
            body={`${formatDateTime(startsAt)}, ${id}`}
            badge={<RentalBadge status={bookingStatus} />}
          />
        )}
      </AdminList>
    </PageContainer>
  )
}

export function OperatorBookingPage() {
  const { code = '' } = useParams()
  const query = useServiceQuery(operatorApi.booking, { code }, undefined, {
    // The operator often waits for the customer here.
    refreshMs: (data) => (data && isRentalOver(data.status) ? false : 15_000),
  })
  return (
    <PageContainer>
      <PageHeader title="Booking" description={code} backTo="/rental/operator/bookings" />
      <QueryStates query={query}>{(booking) => <Details booking={booking} />}</QueryStates>
    </PageContainer>
  )
}

function Details({ booking }: { booking: OperatorBooking }) {
  const { id: code, status, renterStatus, condition, claims, extensions, deposit } = booking
  const decideExtension = useServiceAction(operatorApi.decideExtension)
  const getUrl = async (id: string) => (await callEndpoint(operatorApi.file, { code, id })).url
  return (
    <div className="space-y-4">
      <Card title={booking.vehicle.name} action={<RentalBadge status={status} />}>
        <BookingSummary booking={booking} />
        {booking.cancelReason && <p className="mt-2 text-sm">Reason: {booking.cancelReason}</p>}
      </Card>
      <NextStep booking={booking} />
      {extensions.map((extension) => (
        <Card key={extension.id} title="More time">
          <p>
            Until {formatDateTime(extension.endsAt)}
            {extension.price && `, ${formatRupees(extension.price.total)} more`}
          </p>
          {extension.status === 'requested' ? (
            <div className="mt-3 grid grid-cols-2 gap-3">
              {([false, true] as const).map((isApproved) => (
                <ActionForm
                  key={String(isApproved)}
                  variant={isApproved ? 'primary' : 'secondary'}
                  label={isApproved ? 'Approve' : 'Decline'}
                  title={isApproved ? 'Approve the later return?' : 'Decline the later return?'}
                  body={isApproved ? 'The customer pays before it counts.' : 'The return time stays as it is.'}
                  confirmLabel={isApproved ? 'Approve' : 'Decline'}
                  doneMessage="The customer has been told"
                  onSubmit={() => decideExtension({ code, id: extension.id }, { isApproved })}
                />
              ))}
            </div>
          ) : (
            <p className="text-sm text-muted first-letter:uppercase">{extension.status}</p>
          )}
        </Card>
      ))}
      <Card title="Customer" action={<ReviewBadge status={renterStatus} />}>
        <PersonCard person={{ id: code, ...booking.customer }} />
        {!booking.customer.phone && <p className="mt-2 text-sm text-muted">You see the number once the booking is confirmed.</p>}
      </Card>
      {condition.pickup && <ConditionCard title="Condition at pickup" report={condition.pickup} getUrl={getUrl} />}
      {condition.return && <ConditionCard title="Condition at return" report={condition.return} getUrl={getUrl} />}
      {claims.length > 0 && (
        <Card title="Damage">
          {claims.map((claim) => (
            <ClaimDetails key={claim.id} claim={claim} getUrl={getUrl} />
          ))}
        </Card>
      )}
      <Card title="Price">
        <PriceBreakdown price={booking.price} />
        <p className="mt-3 text-sm text-muted">
          Deposit {formatRupees(deposit.amount)}: {DEPOSIT_STATES[deposit.status].toLowerCase()}
        </p>
      </Card>
      <Section title="Payments">
        <PaymentTable payments={booking.payments} />
      </Section>
      <Card title="Progress">
        <StatusTimeline history={booking.history} labels={RENTAL_LABELS} />
      </Card>
    </div>
  )
}

/** Only what makes sense now. */
function NextStep({ booking }: { booking: OperatorBooking }) {
  const { id: code, status, renterStatus, condition } = booking
  const approve = useServiceAction(operatorApi.approve)
  const decline = useServiceAction(operatorApi.decline)
  const cancel = useServiceAction(operatorApi.cancel)
  const setStatus = useServiceAction(operatorApi.setStatus)

  if (status === 'pending_approval') {
    return (
      <Card title="Answer this request">
        {renterStatus !== 'verified' && (
          <p className="mb-3 text-sm text-muted">SeatGo has not verified this customer yet.</p>
        )}
        <div className="grid grid-cols-2 gap-3">
          <ActionForm
            variant="danger"
            label="Decline"
            title="Decline this request?"
            body="The customer gets everything back and sees your reason."
            confirmLabel="Decline"
            doneMessage="Request declined"
            fields={REASON}
            schema={reasonSchema}
            onSubmit={(values) => decline({ code }, values)}
          />
          <ActionForm
            label="Accept"
            title="Accept this request?"
            confirmLabel="Accept booking"
            doneMessage="Booking confirmed"
            fields={APPROVE_FIELDS}
            schema={approveSchema}
            onSubmit={(values) => approve({ code }, values)}
          />
        </div>
      </Card>
    )
  }
  if (status === 'confirmed') {
    return (
      <Card title="Handover">
        <div className="space-y-3">
          {!condition.pickup ? (
            <RecordCondition code={code} stage="pickup" />
          ) : !condition.pickup.customerAnswer ? (
            <Notice tone="warning">Wait until the customer has looked at the condition report.</Notice>
          ) : (
            <ActionForm
              className="w-full"
              label="Start the trip"
              title="Start the trip?"
              body="The rental time counts from now."
              confirmLabel="Start"
              doneMessage="Trip started"
              onSubmit={() => setStatus({ code }, { status: 'handed_over' })}
            />
          )}
          <div className="grid grid-cols-2 gap-3">
            <ActionForm
              variant="secondary"
              label="Nobody came"
              title="Did the customer not come?"
              body="Call them first. SeatGo applies the rule for customers who do not come."
              confirmLabel="Report"
              doneMessage="Reported"
              // The clock is read when the button is used, so an early report is refused.
              onSubmit={async () => {
                if (Date.now() < booking.startsAt) throw new Error('You can report this after the pickup time.')
                await setStatus({ code }, { status: 'no_show' })
              }}
            />
            <ActionForm
              variant="danger"
              label="Cancel"
              title="Cancel this booking?"
              body="The customer gets everything back."
              confirmLabel="Cancel booking"
              doneMessage="Booking cancelled"
              fields={REASON}
              schema={reasonSchema}
              onSubmit={(values) => cancel({ code }, values)}
            />
          </div>
        </div>
      </Card>
    )
  }
  if (status === 'handed_over' || status === 'overdue') {
    return (
      <Card title="Return">
        {condition.return ? (
          <ActionForm
            className="w-full"
            label="The vehicle is back"
            title="End the trip?"
            confirmLabel="End trip"
            doneMessage="Trip ended"
            onSubmit={() => setStatus({ code }, { status: 'returned' })}
          />
        ) : (
          <RecordCondition code={code} stage="return" />
        )}
      </Card>
    )
  }
  if (status === 'returned') {
    return (
      <Card title="Check the vehicle">
        <div className="space-y-3">
          <ActionForm
            className="w-full"
            label="No new damage"
            title="Finish the check?"
            body="The customer gets the deposit back."
            confirmLabel="Finish"
            doneMessage="Check finished"
            onSubmit={() => setStatus({ code }, { status: 'inspected' })}
          />
          <ReportDamage code={code} />
        </div>
      </Card>
    )
  }
  return null
}

function RecordCondition({ code, stage }: { code: string; stage: ConditionStage }) {
  const record = useServiceAction(operatorApi.recordCondition)
  const photos = usePhotos()
  return (
    <ActionForm
      className="w-full"
      label={stage === 'pickup' ? 'Record condition before the trip' : 'Record condition after the trip'}
      title="Condition report"
      body="Do this together with the customer. Photograph every side."
      confirmLabel="Save report"
      doneMessage="Report saved. The customer can look at it now"
      fields={CONDITION_FIELDS}
      schema={conditionSchema}
      isBusy={photos.isBusy}
      onSubmit={async (values) => {
        if (photos.ids.length === 0) throw new Error('Add at least one photo')
        await record({ code, stage }, { ...values, photoIds: photos.ids })
      }}
    >
      <PhotoUploader label="Photos" purpose="condition_photo" max={12} {...photos.props} />
    </ActionForm>
  )
}

function ReportDamage({ code }: { code: string }) {
  const claim = useServiceAction(operatorApi.claim)
  const photos = usePhotos()
  return (
    <ActionForm
      variant="danger"
      className="w-full"
      label="Report damage"
      title="Report damage"
      body="The customer can accept or contest it. SeatGo decides if you do not agree."
      confirmLabel="Send claim"
      doneMessage="Claim sent"
      fields={CLAIM_FIELDS}
      schema={claimSchema}
      isBusy={photos.isBusy}
      onSubmit={async (values) => {
        if (photos.ids.length === 0) throw new Error('Add at least one photo of the damage')
        await claim({ code }, { ...values, photoIds: photos.ids })
      }}
    >
      <PhotoUploader label="Photos of the damage" purpose="condition_photo" max={8} {...photos.props} />
    </ActionForm>
  )
}
