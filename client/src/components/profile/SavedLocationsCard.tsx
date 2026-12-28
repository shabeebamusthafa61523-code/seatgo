import { useState, type FormEvent } from 'react'
import { Bookmark, Plus, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Sheet } from '@/components/ui/Sheet'
import { TextField } from '@/components/ui/TextField'
import { PLACES, getPlace, isPlaceId } from '@/data/places'
import { useProfileStore } from '@/stores/profile.store'

export function SavedLocationsCard() {
  const { savedLocations, addLocation, removeLocation } = useProfileStore()
  const [isAdding, setIsAdding] = useState(false)

  function add(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const placeId = String(form.get('place'))
    if (!isPlaceId(placeId)) return
    addLocation({ label: String(form.get('label')).trim(), placeId })
    setIsAdding(false)
  }

  return (
    <Card title="Saved locations">
      {savedLocations.length === 0 ? (
        <p className="text-sm text-muted">Save the places you use most to search faster.</p>
      ) : (
        <ul className="divide-y divide-line">
          {savedLocations.map(({ id, label, placeId }) => (
            <li key={id} className="flex min-h-16 items-center gap-3">
              <span className="grid size-10 shrink-0 place-items-center rounded-full bg-mint text-primary">
                <Bookmark className="size-[18px]" aria-hidden />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate font-semibold">{label}</span>
                <span className="block text-sm text-muted">{getPlace(placeId).name}</span>
              </span>
              <button
                type="button"
                aria-label={`Remove ${label}`}
                onClick={() => removeLocation(id)}
                className="grid size-12 place-items-center rounded-xl text-muted transition hover:bg-danger-soft hover:text-danger"
              >
                <Trash2 className="size-5" />
              </button>
            </li>
          ))}
        </ul>
      )}
      <Button variant="secondary" onClick={() => setIsAdding(true)} className="mt-3 w-full">
        <Plus className="size-5" aria-hidden />
        Add a location
      </Button>
      <Sheet open={isAdding} onClose={() => setIsAdding(false)} title="Add a location">
        <form onSubmit={add} className="space-y-4">
          <TextField label="Label" name="label" placeholder="For example, College" required pattern=".*\S.*" maxLength={24} />
          <label className="block text-sm font-semibold">
            Town
            <select
              name="place"
              className="mt-1.5 min-h-12 w-full rounded-xl border border-line bg-canvas px-3 text-base font-normal"
            >
              {PLACES.map(({ id, name }) => (
                <option key={id} value={id}>
                  {name}
                </option>
              ))}
            </select>
          </label>
          <Button type="submit" className="w-full">
            Save location
          </Button>
        </form>
      </Sheet>
    </Card>
  )
}
