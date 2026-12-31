import { PLACES } from '@/data/places'
import { DISTRICTS } from '@/lib/goods'
import type { OperatingAreas } from '@/types/goods'

interface AreaPickerProps {
  value: OperatingAreas
  onChange: (value: OperatingAreas) => void
}

/** Chooses where a provider picks goods up: whole districts, single towns, or both. */
export function AreaPicker({ value, onChange }: AreaPickerProps) {
  const { operatingDistricts, operatingPlaces } = value
  return (
    <div className="space-y-5">
      <Options
        legend="Whole districts"
        hint="Every pickup in the district, including towns that are not listed"
        options={DISTRICTS}
        selected={operatingDistricts}
        onChange={(next) => onChange({ operatingPlaces, operatingDistricts: next })}
      />
      <Options
        legend="Single towns"
        hint="Only pickups in these towns"
        options={PLACES}
        selected={operatingPlaces}
        onChange={(next) => onChange({ operatingDistricts, operatingPlaces: next })}
      />
    </div>
  )
}

interface OptionsProps<Id extends string> {
  legend: string
  hint: string
  options: { id: Id; name: string }[]
  selected: Id[]
  onChange: (selected: Id[]) => void
}

function Options<Id extends string>({ legend, hint, options, selected, onChange }: OptionsProps<Id>) {
  return (
    <fieldset>
      <legend className="text-sm font-semibold">{legend}</legend>
      <p className="text-sm text-muted">{hint}</p>
      <div className="mt-2.5 flex flex-wrap gap-2">
        {options.map(({ id, name }) => (
          <label
            key={id}
            className="flex min-h-11 cursor-pointer items-center rounded-xl border border-line bg-canvas px-3.5 text-sm font-semibold transition has-checked:border-primary has-checked:bg-mint has-checked:text-primary-dark has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-primary"
          >
            <input
              type="checkbox"
              className="sr-only"
              checked={selected.includes(id)}
              onChange={({ target }) =>
                onChange(target.checked ? [...selected, id] : selected.filter((item) => item !== id))
              }
            />
            {name}
          </label>
        ))}
      </div>
    </fieldset>
  )
}
