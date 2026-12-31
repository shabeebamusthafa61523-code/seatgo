import { useState, type FormEvent } from 'react'
import { GoodsPhotoPicker, type PickedPhoto } from '@/components/goods/GoodsPhotoPicker'
import { LocationFields } from '@/components/goods/LocationFields'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { SegmentedControl } from '@/components/ui/SegmentedControl'
import { SelectField } from '@/components/ui/SelectField'
import { Switch } from '@/components/ui/Switch'
import { TextAreaField } from '@/components/ui/TextAreaField'
import { TextField } from '@/components/ui/TextField'
import { addDays, today, toTimestamp } from '@/lib/date'
import { formatLoad, GOODS_TYPE_LABELS } from '@/lib/goods'
import { readLocation } from '@/lib/goodsLocation'
import { PHONE_PATTERN, PHONE_TITLE } from '@/lib/phone'
import type { GoodsBookingDraft, GoodsType, GoodsVehicleCategory } from '@/types/goods'

/** Limits of the API, in goods.validators.ts. */
const MAX_PHOTOS = 6
const MAX_DAYS_AHEAD = 90
const MAX_WEIGHT_KG = 100_000

const SIZES = [
  ['lengthCm', 'Length in cm'],
  ['widthCm', 'Width in cm'],
  ['heightCm', 'Height in cm'],
] as const

interface GoodsBookingFormProps {
  categories: GoodsVehicleCategory[]
  /** Messages from the API by field name. */
  errors: Record<string, string>
  onSubmit: (draft: GoodsBookingDraft) => void
}

export function GoodsBookingForm({ categories, errors, onSubmit }: GoodsBookingFormProps) {
  const [categoryKey, setCategoryKey] = useState(categories[0]?.key ?? '')
  const [timing, setTiming] = useState<'immediate' | 'scheduled'>('immediate')
  const [needsLoading, setNeedsLoading] = useState(false)
  const [needsUnloading, setNeedsUnloading] = useState(false)
  const [hasOtherContact, setHasOtherContact] = useState(false)
  const [photos, setPhotos] = useState<PickedPhoto[]>([])
  const [isUploading, setIsUploading] = useState(false)
  const [timeError, setTimeError] = useState<string>()
  const [sizeError, setSizeError] = useState<string>()
  const category = categories.find(({ key }) => key === categoryKey)

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const element = event.currentTarget
    const form = new FormData(element)
    const text = (name: string) => String(form.get(name) ?? '').trim()

    const [hours, minutes] = text('time').split(':').map(Number)
    const time = hours! * 60 + minutes!
    const isPast = timing === 'scheduled' && toTimestamp(text('date'), time) <= Date.now()
    setTimeError(isPast ? 'Choose a pickup time in the future' : undefined)

    const sizes = SIZES.map(([name]) => text(name))
    const isSizePartial = sizes.some(Boolean) && !sizes.every(Boolean)
    setSizeError(isSizePartial ? 'Enter all three sizes, or none' : undefined)

    if (isPast || isSizePartial) {
      element.querySelector<HTMLInputElement>(`[name=${isPast ? 'time' : 'lengthCm'}]`)?.focus()
      return
    }

    const [lengthCm, widthCm, heightCm] = sizes.map(Number) as [number, number, number]
    onSubmit({
      pickup: readLocation(form, 'pickup'),
      delivery: readLocation(form, 'delivery'),
      timing:
        timing === 'immediate' ? { type: timing } : { type: timing, date: text('date'), time },
      goods: {
        type: text('type') as GoodsType,
        description: text('description'),
        weightKg: Number(text('weightKg')),
        itemCount: Number(text('itemCount')),
        ...(sizes[0] && { dimensions: { lengthCm, widthCm, heightCm } }),
        photoIds: photos.map(({ id }) => id),
      },
      vehicleCategory: categoryKey,
      loadingAssistance: needsLoading,
      unloadingAssistance: needsUnloading,
      instructions: text('instructions'),
      ...(hasOtherContact && {
        contact: { name: text('contactName'), phone: text('contactPhone') },
      }),
    })
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <LocationFields side="pickup" errors={errors} />
      <LocationFields side="delivery" errors={errors} />

      <Card title="Goods">
        <div className="space-y-4">
          <SelectField
            label="What are you sending?"
            name="type"
            required
            options={[
              { value: '', label: 'Choose the kind of goods' },
              ...Object.entries(GOODS_TYPE_LABELS).map(([value, label]) => ({ value, label })),
            ]}
          />
          <TextAreaField
            label="Description"
            name="description"
            required
            minLength={3}
            maxLength={500}
            placeholder="For example, a sofa and two chairs"
            hint="Drivers see this before they answer, so leave out phone numbers"
            error={errors['goods.description']}
          />
          <div className="grid gap-4 min-[380px]:grid-cols-2">
            <TextField
              label="Total weight in kg"
              name="weightKg"
              type="number"
              inputMode="numeric"
              min={1}
              max={category?.maxLoadKg ?? MAX_WEIGHT_KG}
              required
              hint="Your best guess"
              error={errors['goods.weightKg'] ?? errors.weightKg}
            />
            <TextField
              label="Number of items"
              name="itemCount"
              type="number"
              inputMode="numeric"
              min={1}
              max={10_000}
              required
              error={errors['goods.itemCount']}
            />
          </div>
          <fieldset>
            <legend className="mb-3 text-sm text-muted">Size of the largest item (optional)</legend>
            <div className="grid gap-4 min-[380px]:grid-cols-3">
              {SIZES.map(([name, label], index) => (
                <TextField
                  key={name}
                  label={label}
                  name={name}
                  type="number"
                  inputMode="numeric"
                  min={1}
                  max={3000}
                  error={index === 0 ? sizeError : undefined}
                />
              ))}
            </div>
          </fieldset>
          <div>
            <p className="mb-1.5 text-sm font-semibold">Photos (optional)</p>
            <GoodsPhotoPicker
              label="Goods photo"
              purpose="goods_photo"
              max={MAX_PHOTOS}
              hint={`JPEG, PNG or WebP, up to 5 MB each. At most ${MAX_PHOTOS}. Drivers who can take the job see them.`}
              photos={photos}
              onChange={setPhotos}
              onBusy={setIsUploading}
            />
          </div>
        </div>
      </Card>

      <Card title="Vehicle">
        <fieldset>
          <legend className="sr-only">Vehicle type</legend>
          <div className="grid gap-2 sm:grid-cols-2">
            {categories.map(({ key, name, description, maxLoadKg }) => (
              <label
                key={key}
                className="flex min-h-16 cursor-pointer items-center gap-3 rounded-xl border border-line p-3 transition hover:border-primary has-checked:border-primary has-checked:bg-mint"
              >
                <input
                  type="radio"
                  name="vehicleCategory"
                  value={key}
                  checked={key === categoryKey}
                  onChange={() => setCategoryKey(key)}
                  className="size-5 shrink-0 accent-primary"
                />
                <span className="min-w-0">
                  <span className="block font-semibold">{name}</span>
                  {(description || maxLoadKg) && (
                    <span className="block text-sm text-muted">
                      {[description, maxLoadKg && `Up to ${formatLoad(maxLoadKg)}`]
                        .filter(Boolean)
                        .join(' · ')}
                    </span>
                  )}
                </span>
              </label>
            ))}
          </div>
        </fieldset>
        <div className="mt-3">
          <Switch
            label="Help with loading"
            description="Carrying the goods onto the vehicle"
            checked={needsLoading}
            onChange={setNeedsLoading}
          />
          <Switch
            label="Help with unloading"
            description="Carrying them off at the delivery address"
            checked={needsUnloading}
            onChange={setNeedsUnloading}
          />
        </div>
      </Card>

      <Card title="Pickup time">
        <SegmentedControl
          label="Pickup time"
          options={[
            { value: 'immediate', label: 'As soon as possible' },
            { value: 'scheduled', label: 'Choose a time' },
          ]}
          value={timing}
          onChange={setTiming}
        />
        {timing === 'scheduled' && (
          <div className="mt-4 grid gap-4 min-[380px]:grid-cols-2">
            <TextField
              label="Date"
              name="date"
              type="date"
              required
              min={today()}
              max={addDays(today(), MAX_DAYS_AHEAD)}
              error={errors['timing.date']}
            />
            <TextField
              label="Time"
              name="time"
              type="time"
              required
              error={timeError ?? errors['timing.time']}
            />
          </div>
        )}
      </Card>

      <Card title="For your driver">
        <div className="space-y-4">
          <TextAreaField
            label="Handling instructions (optional)"
            name="instructions"
            maxLength={500}
            placeholder="For example, glass top, keep upright"
            hint="Drivers see this only once the job is theirs"
            error={errors.instructions}
          />
          <Switch
            label="Someone else is the contact"
            description="When off, the driver gets your name and number"
            checked={hasOtherContact}
            onChange={setHasOtherContact}
          />
          {hasOtherContact && (
            <div className="grid gap-4 sm:grid-cols-2">
              <TextField
                label="Contact’s name"
                name="contactName"
                required
                minLength={2}
                maxLength={80}
                error={errors['contact.name']}
              />
              <TextField
                label="Contact’s mobile number"
                name="contactPhone"
                type="tel"
                inputMode="tel"
                required
                pattern={PHONE_PATTERN}
                title={PHONE_TITLE}
                error={errors['contact.phone']}
              />
            </div>
          )}
        </div>
      </Card>

      <Button type="submit" disabled={isUploading} className="min-h-14 w-full text-base">
        See the price
      </Button>
    </form>
  )
}
