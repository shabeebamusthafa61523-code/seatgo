import { useEffect, useState } from 'react'
import { Truck } from 'lucide-react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { GoodsBookingForm } from '@/components/goods/GoodsBookingForm'
import { GoodsPriceDetails } from '@/components/goods/GoodsPriceDetails'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { DetailList } from '@/components/ui/DetailList'
import { PageHeader } from '@/components/ui/PageHeader'
import { SkeletonList } from '@/components/ui/Skeleton'
import { ErrorState, StateMessage } from '@/components/ui/StateMessage'
import { useGoodsCategories } from '@/hooks/useGoods'
import { useCreateGoodsBooking, useGoodsEstimate } from '@/hooks/useGoodsBookings'
import { PageContainer } from '@/layouts/PageContainer'
import { toTimestamp } from '@/lib/date'
import { getFieldErrors } from '@/lib/formErrors'
import { formatRupees } from '@/lib/format'
import { describeGoods, formatDateTime, getAreaName } from '@/lib/goods'
import { useUiStore } from '@/stores/ui.store'
import type { GoodsBookingDraft, PricingMode } from '@/types/goods'

/** The details first, then the price of exactly those details. */
export function NewGoodsBookingPage() {
  const categories = useGoodsCategories()
  const [params, setParams] = useSearchParams()
  const [draft, setDraft] = useState<GoodsBookingDraft | null>(null)
  const [errors, setErrors] = useState<Record<string, string>>({})
  // In the address, so that the browser's back button returns to the form. A reload has no draft.
  const isReviewing = params.get('step') === 'price' && draft !== null

  useEffect(() => {
    window.scrollTo(0, 0)
  }, [isReviewing])

  return (
    <PageContainer>
      <PageHeader title={isReviewing ? 'Price' : 'Book a goods vehicle'} backTo="/goods" />
      {categories.error ? (
        <ErrorState error={categories.error} onRetry={categories.refetch} />
      ) : !categories.data ? (
        <SkeletonList count={3} itemClassName="h-56" />
      ) : categories.data.length === 0 ? (
        <StateMessage
          icon={Truck}
          title="Not open yet"
          body="SeatGo has not added any goods vehicles. Please try again later."
        />
      ) : (
        <>
          {/* Stays in place while hidden, so nothing has to be typed again. */}
          <div hidden={isReviewing}>
            <GoodsBookingForm
              categories={categories.data}
              errors={errors}
              onSubmit={(next) => {
                setErrors({})
                setDraft(next)
                setParams({ step: 'price' })
              }}
            />
          </div>
          {isReviewing && (
            <PriceStep
              draft={draft}
              categoryName={
                categories.data.find(({ key }) => key === draft.vehicleCategory)?.name ??
                draft.vehicleCategory
              }
              onFieldErrors={setErrors}
            />
          )}
        </>
      )}
    </PageContainer>
  )
}

interface PriceStepProps {
  draft: GoodsBookingDraft
  categoryName: string
  onFieldErrors: (errors: Record<string, string>) => void
}

const toArea = ({ place, locality = '' }: GoodsBookingDraft['pickup']) =>
  getAreaName({ place, locality })

function PriceStep({ draft, categoryName, onFieldErrors }: PriceStepProps) {
  const navigate = useNavigate()
  const showToast = useUiStore((state) => state.showToast)
  const estimate = useGoodsEstimate(draft)
  const create = useCreateGoodsBooking()
  const { data } = estimate
  const { timing } = draft
  const total = data?.status === 'estimated' ? data.estimate.total : undefined

  function book(pricingMode: PricingMode) {
    create.mutate(
      { ...draft, pricingMode, ...(pricingMode === 'fixed' && { expectedTotal: total }) },
      {
        onSuccess: ({ id }) => {
          showToast(pricingMode === 'fixed' ? 'Booking sent to drivers' : 'Drivers can now send quotes')
          void navigate(`/goods/bookings/${id}`, { replace: true })
        },
        // Prices or vehicle types may have changed since this one was shown.
        onError: () => void estimate.refetch(),
      },
    )
  }

  const error = estimate.error ?? create.error
  const fields = getFieldErrors(error)
  const messages = Object.values(fields)

  return (
    <div className="space-y-4">
      <Card title={`${toArea(draft.pickup)} to ${toArea(draft.delivery)}`}>
        <DetailList
          items={[
            [
              'Pickup',
              timing.type === 'immediate'
                ? 'As soon as possible'
                : formatDateTime(toTimestamp(timing.date, timing.time)),
            ],
            ['Vehicle', categoryName],
            ...describeGoods(draft),
          ]}
        />
      </Card>

      {messages.length > 0 ? (
        <div role="alert" className="rounded-card bg-danger-soft p-4 text-danger">
          <p className="font-bold">Some details need a change</p>
          <ul className="mt-1 text-sm font-semibold">
            {messages.map((message) => (
              <li key={message}>{message}</li>
            ))}
          </ul>
        </div>
      ) : estimate.error ? (
        <ErrorState error={estimate.error} onRetry={estimate.refetch} />
      ) : !data ? (
        <SkeletonList count={1} itemClassName="h-48" />
      ) : (
        <>
          <Card title="Price">
            {data.status === 'estimated' ? (
              <GoodsPriceDetails price={{ kind: 'estimated', ...data.estimate }} />
            ) : (
              <>
                <p className="font-semibold">This needs a quote</p>
                <p className="mt-1 text-sm text-muted">
                  {data.reason} Drivers will send their prices, and you choose.
                </p>
              </>
            )}
          </Card>
          {!data.driversAvailable && (
            <p className="rounded-card bg-accent-soft p-4 text-sm font-semibold text-accent-ink">
              No suitable driver is available near the pickup right now. You can still book and wait
              for one.
            </p>
          )}
          {create.error && (
            <p role="alert" className="rounded-card bg-danger-soft p-4 text-sm font-semibold text-danger">
              {create.error.message}
            </p>
          )}
          {total !== undefined && (
            <div>
              <Button
                className="min-h-14 w-full text-base"
                loading={create.isPending && create.variables.pricingMode === 'fixed'}
                disabled={create.isPending || estimate.isFetching}
                onClick={() => book('fixed')}
              >
                Book at {formatRupees(total)}
              </Button>
              <p className="mt-2 text-center text-sm text-muted">
                It becomes the agreed price when a driver accepts.
              </p>
            </div>
          )}
          <Button
            variant={total === undefined ? 'primary' : 'secondary'}
            className="min-h-14 w-full text-base"
            loading={create.isPending && create.variables.pricingMode === 'quote'}
            disabled={create.isPending || estimate.isFetching}
            onClick={() => book('quote')}
          >
            Ask drivers for quotes
          </Button>
        </>
      )}
      <Button
        variant="secondary"
        className="w-full"
        disabled={create.isPending}
        onClick={() => {
          onFieldErrors(fields)
          void navigate(-1)
        }}
      >
        Change details
      </Button>
    </div>
  )
}
