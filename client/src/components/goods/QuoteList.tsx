import { useState } from 'react'
import { DriverPhoto } from '@/components/rides/DriverPhoto'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { ConfirmSheet } from '@/components/ui/ConfirmSheet'
import { SkeletonList } from '@/components/ui/Skeleton'
import { ErrorState } from '@/components/ui/StateMessage'
import { useGoodsQuotes, useSelectQuote } from '@/hooks/useGoodsBookings'
import { formatRupees, pluralize } from '@/lib/format'
import { formatDateTime, formatLoad } from '@/lib/goods'
import { useUiStore } from '@/stores/ui.store'
import type { CustomerQuote } from '@/types/goods'

/** Quotes that can be chosen now, cheapest first. */
export function QuoteList({ bookingId }: { bookingId: string }) {
  const { data, error, refetch } = useGoodsQuotes(bookingId)
  const showToast = useUiStore((state) => state.showToast)
  const [chosen, setChosen] = useState<CustomerQuote | null>(null)
  const select = useSelectQuote()

  return (
    <Card title="Quotes">
      {error ? (
        <ErrorState error={error} onRetry={refetch} />
      ) : !data ? (
        <SkeletonList count={2} itemClassName="h-32" />
      ) : data.length === 0 ? (
        <p className="text-sm text-muted">
          No quote can be chosen right now. New ones will appear here.
        </p>
      ) : (
        <ul className="divide-y divide-line">
          {data.map((quote) => (
            <li key={quote.id} className="py-4 first:pt-0 last:pb-0">
              <Quote
                quote={quote}
                onChoose={() => {
                  select.reset()
                  setChosen(quote)
                }}
              />
            </li>
          ))}
        </ul>
      )}
      <ConfirmSheet
        open={chosen !== null}
        title={chosen ? `Choose ${chosen.driver.name}?` : ''}
        body={
          chosen
            ? `The agreed price will be ${formatRupees(chosen.total)}. The other quotes are declined, and ${chosen.driver.name} gets your address and phone number.`
            : ''
        }
        confirmLabel="Choose quote"
        dismissLabel="Go back"
        variant="primary"
        loading={select.isPending}
        error={select.error}
        onConfirm={() =>
          chosen &&
          select.mutate(
            { id: bookingId, quoteId: chosen.id },
            {
              onSuccess: () => {
                setChosen(null)
                showToast('Driver confirmed')
              },
            },
          )
        }
        onClose={() => setChosen(null)}
      />
    </Card>
  )
}

function Quote({ quote, onChoose }: { quote: CustomerQuote; onChoose: () => void }) {
  const { id, driver, vehicle, total, vehicleFare, loadingCharge, unloadingCharge, note } = quote
  const extras = [
    loadingCharge > 0 && `loading ${formatRupees(loadingCharge)}`,
    unloadingCharge > 0 && `unloading ${formatRupees(unloadingCharge)}`,
  ].filter(Boolean)

  return (
    <article>
      <div className="flex items-start gap-3">
        <DriverPhoto driver={{ id, ...driver }} />
        <div className="min-w-0 flex-1">
          <h3 className="font-bold wrap-break-word">{driver.name}</h3>
          <p className="text-sm text-muted">
            {driver.jobsCompleted > 0
              ? `${pluralize(driver.jobsCompleted, 'goods job')} completed`
              : 'New to goods transport'}
          </p>
          <p className="text-sm text-muted">
            {vehicle.model}, carries {formatLoad(vehicle.maxLoadKg)}
          </p>
        </div>
        <p className="shrink-0 text-xl font-extrabold">{formatRupees(total)}</p>
      </div>
      {extras.length > 0 && (
        <p className="mt-2 text-sm text-muted">
          Vehicle {formatRupees(vehicleFare)}, {extras.join(', ')}
        </p>
      )}
      {note && <p className="mt-2 text-[15px] wrap-break-word">{note}</p>}
      {vehicle.photos.some(({ url }) => url) && (
        <ul className="mt-3 flex gap-2 overflow-x-auto">
          {vehicle.photos.map(({ id: photoId, url }, index) => (
            <li key={photoId} className="shrink-0">
              <img
                src={url}
                alt={`${vehicle.model}, photo ${index + 1}`}
                className="h-20 w-28 rounded-xl object-cover"
              />
            </li>
          ))}
        </ul>
      )}
      <div className="mt-3 flex items-center justify-between gap-3">
        <p className="text-sm text-muted">Valid until {formatDateTime(quote.expiresAt)}</p>
        <Button variant="secondary" aria-label={`Choose ${driver.name}`} onClick={onChoose}>
          Choose
        </Button>
      </div>
    </article>
  )
}
