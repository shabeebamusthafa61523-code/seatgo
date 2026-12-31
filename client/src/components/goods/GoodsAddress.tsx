import { MapPin } from 'lucide-react'
import { getAreaName, getDistrictName } from '@/lib/goods'
import type { GoodsAddress as Address } from '@/types/goods'

export function GoodsAddress({ label, location }: { label: string; location: Address }) {
  const { address, district, pin } = location
  const districtName = getDistrictName(district)
  return (
    <div>
      <h3 className="text-sm text-muted">{label}</h3>
      <p className="font-semibold">
        {getAreaName(location)}
        {districtName && `, ${districtName} district`}
      </p>
      <p className="text-[15px] wrap-break-word">{address}</p>
      {pin && (
        <a
          href={`https://www.openstreetmap.org/?mlat=${pin.lat}&mlon=${pin.lng}#map=17/${pin.lat}/${pin.lng}`}
          target="_blank"
          rel="noreferrer"
          className="inline-flex min-h-11 items-center gap-2 text-sm font-bold text-primary-dark hover:underline"
        >
          <MapPin className="size-4" aria-hidden />
          Open {label.toLowerCase()} on a map
        </a>
      )}
    </div>
  )
}
