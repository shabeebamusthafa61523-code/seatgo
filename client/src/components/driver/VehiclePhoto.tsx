import { CarFront } from 'lucide-react'
import type { DriverVehicle } from '@/types/driver'

interface VehiclePhotoProps {
  vehicle: Pick<DriverVehicle, 'model' | 'photos'>
  className: string
}

/** The first photo of a vehicle, or an icon when there are none. */
export function VehiclePhoto({ vehicle, className }: VehiclePhotoProps) {
  const photo = vehicle.photos.at(0)
  return photo ? (
    <img
      src={photo}
      alt={`Photo of ${vehicle.model}`}
      className={`shrink-0 rounded-xl object-cover ${className}`}
    />
  ) : (
    <span className={`grid shrink-0 place-items-center rounded-xl bg-mint text-primary ${className}`}>
      <CarFront className="size-7" aria-hidden />
    </span>
  )
}
