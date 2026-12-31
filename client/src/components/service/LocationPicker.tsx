import { useState } from 'react'
import { LocateFixed } from 'lucide-react'
import { MapView } from '@/components/service/MapView'
import { Button } from '@/components/ui/Button'
import { FieldMessage } from '@/components/ui/FieldMessage'
import { TextAreaField } from '@/components/ui/TextAreaField'
import type { GeoPoint } from '@/types/service'

/** Above this the pin may be on the wrong road. */
const POOR_ACCURACY_M = 100

export interface PickedLocation {
  pin?: GeoPoint
  /** How exact the device was, in metres. Missing when the person placed the pin. */
  accuracyM?: number
  /** Address or landmark in words. */
  landmark: string
}

interface LocationPickerProps {
  label: string
  hint?: string
  value: PickedLocation
  error?: string
  /** Offers the position of this device. */
  canLocate?: boolean
  onChange: (value: PickedLocation) => void
}

/** Position of the device, a pin on the map and words. Any of them works alone. */
export function LocationPicker({
  label,
  hint = 'A landmark, shop, junction or kilometre stone nearby',
  value,
  error,
  canLocate = true,
  onChange,
}: LocationPickerProps) {
  const [isLocating, setIsLocating] = useState(false)
  const [problem, setProblem] = useState<string>()
  const isPoor = value.accuracyM !== undefined && value.accuracyM > POOR_ACCURACY_M

  function locate() {
    setProblem(undefined)
    if (!('geolocation' in navigator)) {
      setProblem('This device cannot share its position. Tap the map or describe the place.')
      return
    }
    setIsLocating(true)
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setIsLocating(false)
        onChange({
          ...value,
          pin: { lat: coords.latitude, lng: coords.longitude },
          accuracyM: Math.round(coords.accuracy),
        })
      },
      ({ code, PERMISSION_DENIED }) => {
        setIsLocating(false)
        setProblem(
          code === PERMISSION_DENIED
            ? 'Location access is off. Allow it in your browser, or tap the map and describe the place.'
            : 'The GPS signal is too weak. Move into the open and try again, or tap the map and describe the place.',
        )
      },
      { enableHighAccuracy: true, timeout: 15_000, maximumAge: 30_000 },
    )
  }

  return (
    <div className="space-y-3">
      {canLocate && (
        <Button variant="secondary" loading={isLocating} onClick={locate} className="w-full">
          {!isLocating && <LocateFixed className="size-5" aria-hidden />}
          {isLocating ? 'Finding you…' : 'Use my current location'}
        </Button>
      )}
      <FieldMessage error={problem} />
      <MapView
        label={`Map for ${label.toLowerCase()}. Tap to place the pin.`}
        markers={value.pin ? [{ id: 'pin', label, ...value.pin }] : []}
        onPick={(pin) => onChange({ ...value, pin, accuracyM: undefined })}
      />
      <div role="status">
        {isPoor ? (
          <p className="rounded-xl bg-accent-soft p-3 text-sm font-semibold text-accent-ink">
            Your position is only exact to about {value.accuracyM} m. Tap the map to correct the pin,
            and describe the place below.
          </p>
        ) : value.pin ? (
          <p className="text-sm text-muted">Pin placed. Tap the map to move it.</p>
        ) : (
          <p className="text-sm text-muted">Tap the map to place a pin.</p>
        )}
      </div>
      <TextAreaField
        label={label}
        rows={2}
        maxLength={300}
        hint={hint}
        error={error}
        value={value.landmark}
        onChange={(event) => onChange({ ...value, landmark: event.target.value })}
      />
    </div>
  )
}
