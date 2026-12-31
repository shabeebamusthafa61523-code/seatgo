import { useState } from 'react'
import { Phone } from 'lucide-react'
import { useParams } from 'react-router-dom'
import { ReasonSheet } from '@/components/admin/ReasonSheet'
import { ComplaintsCard } from '@/components/goods/ComplaintsCard'
import { GoodsAddress } from '@/components/goods/GoodsAddress'
import { GoodsFiles } from '@/components/goods/GoodsFiles'
import { GoodsHistory } from '@/components/goods/GoodsHistory'
import { GoodsPriceDetails } from '@/components/goods/GoodsPriceDetails'
import { GoodsStatusPanel } from '@/components/goods/GoodsStatusPanel'
import { QuoteList } from '@/components/goods/QuoteList'
import { DriverPhoto } from '@/components/rides/DriverPhoto'
import { Button, ButtonLink } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { ConfirmSheet } from '@/components/ui/ConfirmSheet'
import { DetailList } from '@/components/ui/DetailList'
import { PageHeader } from '@/components/ui/PageHeader'
import { SkeletonList } from '@/components/ui/Skeleton'
import { ErrorState } from '@/components/ui/StateMessage'
import {
  useCancelGoodsBooking,
  useConfirmReceipt,
  useGoodsBooking,
} from '@/hooks/useGoodsBookings'
import { PageContainer } from '@/layouts/PageContainer'
import { canCancelGoods, describeGoods, describePickupTime, isFinished } from '@/lib/goods'
import { getFileUrl } from '@/services/goodsBookings.service'
import { useUiStore } from '@/stores/ui.store'
import type { GoodsBooking } from '@/types/goods'

export function GoodsBookingPage() {
  const { bookingId = '' } = useParams()
  const { data: booking, error, refetch } = useGoodsBooking(bookingId)

  return (
    <PageContainer>
      <PageHeader title="Goods booking" description={`Booking ID ${bookingId}`} backTo="/goods" />
      {booking ? (
        // Shown even when a later refresh fails.
        <BookingDetails booking={booking} />
      ) : error ? (
        <ErrorState error={error} onRetry={refetch} />
      ) : (
        <SkeletonList count={3} itemClassName="h-40" />
      )}
    </PageContainer>
  )
}

function BookingDetails({ booking }: { booking: GoodsBooking }) {
  const { id, status, goods, proof, contact, deliveryCode } = booking
  const openFile = (fileId: string) => getFileUrl(id, fileId)

  return (
    <div className="space-y-4">
      <GoodsStatusPanel booking={booking} />
      {deliveryCode && (
        <Card title="Delivery code">
          <p className="text-3xl font-extrabold tracking-[0.2em]">{deliveryCode}</p>
          <p className="mt-2 text-sm text-muted">
            Give it to the driver only when your goods have arrived.
          </p>
        </Card>
      )}
      {status === 'delivered' && <ReceiptCard booking={booking} />}
      {status === 'quotation_received' && !booking.isExpired && <QuoteList bookingId={id} />}
      <DriverCard booking={booking} />
      <Card title="Price">
        <GoodsPriceDetails price={booking.price} />
      </Card>
      <Card title="Trip">
        <div className="space-y-4">
          <DetailList
            items={[
              ['Pickup time', describePickupTime(booking)],
              ['Vehicle type', booking.vehicleCategory.name],
              ['Contact', `${contact.name}, ${contact.phone}`],
            ]}
          />
          <GoodsAddress label="Pickup" location={booking.pickup} />
          <GoodsAddress label="Delivery" location={booking.delivery} />
          {booking.instructions && (
            <p className="border-t border-line pt-4 text-[15px] wrap-break-word">
              {booking.instructions}
            </p>
          )}
        </div>
      </Card>
      <Card title="Goods">
        <p className="mb-3 text-[15px] wrap-break-word">{goods.description}</p>
        <DetailList items={describeGoods(booking)} />
        <GoodsFiles ids={goods.photoIds} label="Goods photo" getUrl={openFile} />
      </Card>
      {(proof.photoIds.length > 0 || proof.note) && status !== 'delivered' && (
        <Card title="Delivery proof">
          <Proof booking={booking} />
        </Card>
      )}
      <Card title="Progress">
        <GoodsHistory history={booking.history} />
      </Card>
      <ComplaintsCard bookingId={id} />
      {canCancelGoods(booking) && <CancelButton booking={booking} />}
      {(isFinished(status) || booking.isExpired) && (
        <ButtonLink to="/goods/new" variant="secondary" className="w-full">
          Book another goods vehicle
        </ButtonLink>
      )}
    </div>
  )
}

function DriverCard({ booking: { driver, vehicle } }: { booking: GoodsBooking }) {
  if (!driver) return null
  return (
    <Card title="Driver">
      <div className="flex items-center gap-3">
        <DriverPhoto driver={driver} />
        <div className="min-w-0 flex-1">
          <p className="font-bold wrap-break-word">{driver.name}</p>
          {vehicle && (
            <p className="text-sm text-muted">
              {vehicle.model}, <strong className="font-bold text-ink">{vehicle.registration}</strong>
            </p>
          )}
        </div>
      </div>
      {driver.phone && (
        <a
          href={`tel:${driver.phone.replace(/\s/g, '')}`}
          className="mt-4 flex min-h-12 items-center justify-center gap-2 rounded-xl bg-mint px-5 text-[15px] font-bold text-primary-dark transition hover:bg-mint-dark"
        >
          <Phone className="size-5" aria-hidden />
          Call {driver.phone}
        </a>
      )}
    </Card>
  )
}

function Proof({ booking: { id, proof } }: { booking: GoodsBooking }) {
  return (
    <>
      {proof.note && <p className="text-[15px] wrap-break-word">{proof.note}</p>}
      <GoodsFiles
        ids={proof.photoIds}
        label="Delivery photo"
        getUrl={(fileId) => getFileUrl(id, fileId)}
      />
    </>
  )
}

function ReceiptCard({ booking }: { booking: GoodsBooking }) {
  const [isOpen, setIsOpen] = useState(false)
  const showToast = useUiStore((state) => state.showToast)
  const { mutate, isPending, error, reset } = useConfirmReceipt()

  return (
    <Card title="Did everything arrive?">
      <p className="text-sm text-muted">If something is missing or damaged, report a problem below.</p>
      <Proof booking={booking} />
      <Button
        className="mt-4 w-full"
        onClick={() => {
          reset()
          setIsOpen(true)
        }}
      >
        Confirm delivery
      </Button>
      <ConfirmSheet
        open={isOpen}
        title="Did you get all your goods?"
        body="This completes the booking and cannot be undone."
        confirmLabel="Yes, confirm"
        dismissLabel="Not yet"
        variant="primary"
        loading={isPending}
        error={error}
        onConfirm={() =>
          mutate(
            { id: booking.id },
            {
              onSuccess: () => {
                setIsOpen(false)
                showToast('Delivery confirmed')
              },
            },
          )
        }
        onClose={() => setIsOpen(false)}
      />
    </Card>
  )
}

function CancelButton({ booking }: { booking: GoodsBooking }) {
  const [isOpen, setIsOpen] = useState(false)
  const showToast = useUiStore((state) => state.showToast)
  const { mutate, isPending, error, reset } = useCancelGoodsBooking()

  return (
    <>
      <Button
        variant="danger"
        className="w-full"
        onClick={() => {
          reset()
          setIsOpen(true)
        }}
      >
        Cancel booking
      </Button>
      <ReasonSheet
        open={isOpen}
        title="Cancel this booking?"
        body={
          booking.driver
            ? `${booking.driver.name} is already booked for this. Call before you cancel, because they may be on the way.`
            : 'Drivers will no longer see it, and open quotes are closed.'
        }
        confirmLabel="Cancel booking"
        label="Reason (optional)"
        isOptional
        loading={isPending}
        error={error}
        onConfirm={(reason) =>
          mutate(
            { id: booking.id, reason: reason || undefined },
            {
              onSuccess: () => {
                setIsOpen(false)
                showToast('Booking cancelled')
              },
            },
          )
        }
        onClose={() => setIsOpen(false)}
      />
    </>
  )
}
