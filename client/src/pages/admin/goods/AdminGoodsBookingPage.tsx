import { useParams } from 'react-router-dom'
import { ActionButton } from '@/components/admin/ActionButton'
import { AdminDetails } from '@/components/admin/AdminDetails'
import { ComplaintBadge } from '@/components/admin/badges'
import { GoodsAddress } from '@/components/goods/GoodsAddress'
import { GoodsFiles } from '@/components/goods/GoodsFiles'
import { GoodsHistory } from '@/components/goods/GoodsHistory'
import { GoodsPriceDetails } from '@/components/goods/GoodsPriceDetails'
import { GoodsStatusBadge } from '@/components/goods/GoodsStatusBadge'
import { Badge, type Tone } from '@/components/ui/Badge'
import { ButtonLink } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { DetailList } from '@/components/ui/DetailList'
import { PageHeader } from '@/components/ui/PageHeader'
import { useAdminGoodsBooking, useChangeGoodsBooking } from '@/hooks/useAdminGoods'
import { PageContainer } from '@/layouts/PageContainer'
import { formatRupees } from '@/lib/format'
import {
  COMPLAINT_LABELS,
  describeGoods,
  formatDateTime,
} from '@/lib/goods'
import { getBookingFileUrl, type BookingAction } from '@/services/adminGoods.service'
import type { AdminGoodsBooking } from '@/types/adminGoods'
import type { GoodsQuote, GoodsStatus } from '@/types/goods'

const FILE_HINT = 'Opening a photo is recorded in the activity log.'
const CANCELLED_BY = { customer: 'The customer', driver: 'The driver', admin: 'SeatGo' }
const CONFIRMED_BY = { photo: 'Delivery photo', code: 'Delivery code', admin: 'SeatGo' }

const QUOTE_STATUS: Record<GoodsQuote['status'], { label: string; tone: Tone }> = {
  active: { label: 'Open', tone: 'amber' },
  selected: { label: 'Chosen', tone: 'green' },
  not_selected: { label: 'Not chosen', tone: 'grey' },
  withdrawn: { label: 'Withdrawn', tone: 'grey' },
  closed: { label: 'Closed', tone: 'grey' },
  expired: { label: 'Expired', tone: 'grey' },
}

/** What an admin may do, by status. The API has the same rules in goodsStatus.ts. */
const CAN_DELIVER: GoodsStatus[] = ['goods_picked_up', 'in_transit']
const CANNOT_CANCEL: GoodsStatus[] = ['delivered', 'completed', 'cancelled']

export function AdminGoodsBookingPage() {
  const { bookingId = '' } = useParams()
  const query = useAdminGoodsBooking(bookingId)

  return (
    <PageContainer wide>
      <PageHeader title="Goods booking" description={bookingId} backTo="/admin/goods/bookings" />
      <AdminDetails query={query}>{(booking) => <BookingDetails booking={booking} />}</AdminDetails>
    </PageContainer>
  )
}

function BookingDetails({ booking }: { booking: AdminGoodsBooking }) {
  const { goods, driver, vehicle, proof, quotes, complaints, previousDrivers } = booking
  const unfinished = complaints.find(({ status }) => status === 'open' || status === 'in_review')

  const tripItems: [string, string][] = [
    ['Pickup time', formatDateTime(booking.pickupAt)],
    ['Vehicle type', booking.vehicleCategory.name],
    ['Booked', formatDateTime(booking.createdAt)],
  ]
  if (booking.deliveryConfirmation) {
    const { method, at } = booking.deliveryConfirmation
    tripItems.push(['Delivery shown by', `${CONFIRMED_BY[method]}, ${formatDateTime(at)}`])
  }
  if (booking.receiptConfirmedAt) {
    tripItems.push(['Customer confirmed', formatDateTime(booking.receiptConfirmedAt)])
  }
  if (booking.cancelledBy) tripItems.push(['Cancelled by', CANCELLED_BY[booking.cancelledBy]])

  return (
    <div className="grid gap-4 lg:grid-cols-2 lg:items-start">
      <div className="space-y-4">
        <Card title="Booking" action={<GoodsStatusBadge status={booking.status} />}>
          {booking.isExpired && (
            <p className="mb-3 rounded-xl bg-accent-soft p-3 text-sm font-semibold text-accent-ink">
              Nobody answered before {formatDateTime(booking.openUntil)}. Drivers no longer see it.
            </p>
          )}
          <DetailList items={tripItems} />
          {booking.cancelReason && (
            <p className="mt-4 border-t border-line pt-4 text-[15px]">{booking.cancelReason}</p>
          )}
        </Card>
        <Card title="Addresses">
          <div className="space-y-4">
            <GoodsAddress label="Pickup" location={booking.pickup} />
            <GoodsAddress label="Delivery" location={booking.delivery} />
          </div>
          {booking.instructions && (
            <p className="mt-4 border-t border-line pt-4 text-[15px]">{booking.instructions}</p>
          )}
        </Card>
        <Card title="Goods">
          <p className="mb-3 text-[15px]">{goods.description}</p>
          <DetailList items={describeGoods(booking)} />
          <GoodsFiles
            ids={goods.photoIds}
            label="Goods photo"
            hint={FILE_HINT}
            getUrl={(fileId) => getBookingFileUrl(booking.id, fileId)}
          />
        </Card>
        <Card title="Price">
          <GoodsPriceDetails price={booking.price} />
        </Card>
        <BookingActions booking={booking} />
      </div>

      <div className="space-y-4">
        <Card title="People">
          <DetailList
            items={[
              ['Contact', booking.contact.name],
              ['Contact’s phone', booking.contact.phone],
              ['Driver', driver?.name ?? 'None yet'],
              ...(driver?.phone ? [['Driver’s phone', driver.phone] as [string, string]] : []),
              ...(vehicle
                ? [['Vehicle', `${vehicle.model}, ${vehicle.registration}`] as [string, string]]
                : []),
            ]}
          />
          <div className="mt-4 grid grid-cols-2 gap-3">
            <ButtonLink to={`/admin/users/${booking.customerId}`} variant="secondary">
              Customer
            </ButtonLink>
            {driver && (
              <ButtonLink to={`/admin/goods/providers/${driver.id}`} variant="secondary">
                Driver
              </ButtonLink>
            )}
          </div>
        </Card>
        {(proof.photoIds.length > 0 || proof.note) && (
          <Card title="Delivery proof">
            {proof.note && <p className="text-[15px]">{proof.note}</p>}
            <GoodsFiles
            ids={proof.photoIds}
            label="Delivery photo"
            hint={FILE_HINT}
            getUrl={(fileId) => getBookingFileUrl(booking.id, fileId)}
          />
          </Card>
        )}
        {complaints.length > 0 && (
          <Card title="Complaints">
            <ul className="divide-y divide-line">
              {complaints.map(({ id, category, description, status, resolution, createdAt }) => (
                <li key={id} className="py-3 first:pt-0 last:pb-0">
                  <div className="flex items-start justify-between gap-3">
                    <p className="font-bold">{COMPLAINT_LABELS[category]}</p>
                    <ComplaintBadge status={status} />
                  </div>
                  <p className="text-sm text-muted">{formatDateTime(createdAt)}</p>
                  <p className="mt-1 text-[15px] wrap-break-word">{description}</p>
                  {resolution && <p className="mt-1 text-sm font-semibold">{resolution}</p>}
                </li>
              ))}
            </ul>
            {unfinished && (
              <ButtonLink
                to={`/admin/goods/complaints?status=${unfinished.status}`}
                variant="secondary"
                className="mt-4 w-full"
              >
                Handle complaints
              </ButtonLink>
            )}
          </Card>
        )}
        {booking.pricingMode === 'quote' && (
          <Card title="Quotes">
            {quotes.length === 0 ? (
              <p className="text-sm text-muted">No driver has sent a quote.</p>
            ) : (
              <ul className="divide-y divide-line">
                {quotes.map(({ id, driver: from, total, note, status, createdAt }) => (
                  <li key={id} className="flex items-start justify-between gap-3 py-3">
                    <div className="min-w-0">
                      <p className="font-bold">
                        {formatRupees(total)}, {from.name}
                      </p>
                      <p className="text-sm text-muted">{formatDateTime(createdAt)}</p>
                      {note && <p className="mt-1 text-sm wrap-break-word">{note}</p>}
                    </div>
                    <Badge tone={QUOTE_STATUS[status].tone}>{QUOTE_STATUS[status].label}</Badge>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        )}
        {previousDrivers.length > 0 && (
          <Card title="Drivers who gave it up">
            <ul className="divide-y divide-line">
              {previousDrivers.map(({ id, name, cancelledAt, reason }) => (
                <li key={`${id}-${cancelledAt}`} className="py-3 first:pt-0 last:pb-0">
                  <p className="font-bold">{name}</p>
                  <p className="text-sm text-muted">{formatDateTime(cancelledAt)}</p>
                  {reason && <p className="mt-1 text-[15px]">{reason}</p>}
                </li>
              ))}
            </ul>
          </Card>
        )}
        <Card title="History">
          <GoodsHistory history={booking.history} />
        </Card>
      </div>
    </div>
  )
}

function BookingActions({ booking: { id, status } }: { booking: AdminGoodsBooking }) {
  const { mutateAsync } = useChangeGoodsBooking()
  const run = (action: BookingAction) => (reason: string) => mutateAsync({ id, action, reason })
  const canDeliver = CAN_DELIVER.includes(status)
  const canComplete = status === 'delivered'
  const canCancel = !CANNOT_CANCEL.includes(status)
  if (!canDeliver && !canComplete && !canCancel) return null

  return (
    <Card title="Step in">
      <p className="mb-4 text-sm text-muted">
        SeatGo does not alert the customer or driver about these changes yet, so call them too.
      </p>
      <div className="grid gap-3">
        {canDeliver && (
          <ActionButton
            variant="secondary"
            label="Mark as delivered"
            title="Mark as delivered?"
            body="Only when you know the goods arrived and the driver could not show it with a photo or code."
            confirmLabel="Mark delivered"
            doneMessage="Marked as delivered"
            onConfirm={run('deliver')}
          />
        )}
        {canComplete && (
          <ActionButton
            variant="secondary"
            label="Complete booking"
            title="Complete this booking?"
            body="Only when the customer does not confirm the delivery. It counts as a finished job for the driver and cannot be undone."
            confirmLabel="Complete"
            doneMessage="Booking completed"
            onConfirm={run('complete')}
          />
        )}
        {canCancel && (
          <ActionButton
            label="Cancel booking"
            title="Cancel this booking?"
            body={
              canDeliver
                ? 'The goods are already on the vehicle. Agree where they go before you cancel. The customer and driver will see your reason.'
                : 'Open quotes are closed too. The customer and any driver will see your reason.'
            }
            confirmLabel="Cancel booking"
            doneMessage="Booking cancelled"
            onConfirm={run('cancel')}
          />
        )}
      </div>
    </Card>
  )
}
