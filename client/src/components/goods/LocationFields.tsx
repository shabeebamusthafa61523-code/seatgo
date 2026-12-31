import { useState } from 'react'
import { LocateFixed, X } from 'lucide-react'
import { Card } from '@/components/ui/Card'
import { FieldMessage } from '@/components/ui/FieldMessage'
import { SelectField } from '@/components/ui/SelectField'
import { TextAreaField } from '@/components/ui/TextAreaField'
import { TextField } from '@/components/ui/TextField'
import { PLACES } from '@/data/places'
import { DISTRICTS } from '@/lib/goods'
import type { LocationSide, Pin } from '@/lib/goodsLocation'

const ELSEWHERE = 'elsewhere'
const TOWNS = [
  { value: '', label: 'Choose a town' },
  ...PLACES.map(({ id, name }) => ({ value: id as string, label: name })),
  { value: ELSEWHERE, label: 'Somewhere else' },
]

interface LocationFieldsProps {
  side: LocationSide
  /** Messages from the API by field name. */
  errors: Record<string, string>
}

/** The fields of one address. Read them with lib/goodsLocation. */
export function LocationFields({ side, errors }: LocationFieldsProps) {
  const [town, setTown] = useState('')
  const isPickup = side === 'pickup'

  return (
    <Card title={isPickup ? 'Pickup' : 'Delivery'}>
      <div className="space-y-4">
        <SelectField
          label={isPickup ? 'Pickup town' : 'Delivery town'}
          name={`${side}.place`}
          options={TOWNS}
          required
          value={town}
          onChange={(event) => setTown(event.target.value)}
        />
        {town === ELSEWHERE && (
          <div className="grid gap-4 sm:grid-cols-2">
            <TextField
              label="Name of the place"
              name={`${side}.locality`}
              required
              minLength={2}
              maxLength={80}
              error={errors[`${side}.locality`]}
            />
            <SelectField
              label={isPickup ? 'District' : 'District (optional)'}
              name={`${side}.district`}
              // Drivers are found by the district of the pickup.
              required={isPickup}
              options={[
                { value: '', label: 'Choose a district' },
                ...DISTRICTS.map(({ id, name }) => ({ value: id, label: name })),
              ]}
            />
          </div>
        )}
        <TextAreaField
          label={isPickup ? 'Pickup address' : 'Delivery address'}
          name={`${side}.address`}
          rows={2}
          required
          minLength={5}
          maxLength={300}
          hint="Drivers see this only once the job is theirs"
          error={errors[`${side}.address`]}
        />
        {isPickup && <PinField name={`${side}.pin`} />}
      </div>
    </Card>
  )
}

function PinField({ name }: { name: string }) {
  const [pin, setPin] = useState<Pin | null>(null)
  const [isLocating, setIsLocating] = useState(false)
  const [error, setError] = useState<string>()

  function locate() {
    setError(undefined)
    if (!('geolocation' in navigator)) {
      setError('This device cannot share its position')
      return
    }
    setIsLocating(true)
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setPin({ lat: coords.latitude, lng: coords.longitude })
        setIsLocating(false)
      },
      ({ code, PERMISSION_DENIED }) => {
        setError(
          code === PERMISSION_DENIED
            ? 'Allow location access to add your position'
            : 'We could not find your position. Try again.',
        )
        setIsLocating(false)
      },
      { enableHighAccuracy: true, timeout: 10_000, maximumAge: 60_000 },
    )
  }

  return (
    <div>
      <input type="hidden" name={name} value={pin ? JSON.stringify(pin) : ''} />
      <button
        type="button"
        disabled={isLocating}
        onClick={pin ? () => setPin(null) : locate}
        className="inline-flex min-h-11 items-center gap-2 text-sm font-bold text-primary-dark hover:underline disabled:opacity-60"
      >
        {pin ? <X className="size-4" aria-hidden /> : <LocateFixed className="size-4" aria-hidden />}
        {isLocating ? 'Finding you…' : pin ? 'Remove my position' : 'I am at the pickup, add my position'}
      </button>
      <FieldMessage
        hint={pin ? 'Your position is added. It helps the driver find you.' : undefined}
        error={error}
      />
    </div>
  )
}
