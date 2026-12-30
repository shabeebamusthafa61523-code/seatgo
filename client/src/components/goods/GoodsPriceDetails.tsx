import { DetailList } from '@/components/ui/DetailList'
import { formatRupees } from '@/lib/format'
import type { GoodsPrice } from '@/types/goods'

/** Says plainly whether a price is agreed or only an estimate. */
export function GoodsPriceDetails({ price }: { price: GoodsPrice }) {
  if (price.kind === 'quotation_required') {
    return <p className="text-sm text-muted">No price yet. Drivers send quotes for this booking.</p>
  }

  const { vehicleFare, loadingCharge, unloadingCharge, total } = price
  const items: [string, string][] = [['Vehicle', formatRupees(vehicleFare)]]
  if (loadingCharge) items.push(['Loading help', formatRupees(loadingCharge)])
  if (unloadingCharge) items.push(['Unloading help', formatRupees(unloadingCharge)])
  items.push([price.kind === 'confirmed' ? 'Agreed price' : 'Estimated price', formatRupees(total)])

  return (
    <>
      <DetailList items={items} />
      {price.kind === 'estimated' && (
        <p className="mt-3 text-sm text-muted">
          Based on about {price.distanceKm} km. This is not an agreed price.
        </p>
      )}
    </>
  )
}
