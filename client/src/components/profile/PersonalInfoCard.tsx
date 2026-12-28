import { useState, type FormEvent } from 'react'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { DetailList } from '@/components/ui/DetailList'
import { Sheet } from '@/components/ui/Sheet'
import { TextField } from '@/components/ui/TextField'
import { useProfileStore } from '@/stores/profile.store'
import { useUiStore } from '@/stores/ui.store'

export function PersonalInfoCard() {
  const { info, updateInfo } = useProfileStore()
  const showToast = useUiStore((state) => state.showToast)
  const [isEditing, setIsEditing] = useState(false)

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const read = (name: string) => String(form.get(name)).trim()
    updateInfo({ name: read('name'), phone: read('phone'), email: read('email') })
    setIsEditing(false)
    showToast('Details saved')
  }

  return (
    <Card
      title="Personal information"
      action={
        <button
          type="button"
          onClick={() => setIsEditing(true)}
          className="-my-2 min-h-11 px-2 text-sm font-bold text-primary-dark hover:underline"
        >
          Edit
        </button>
      }
    >
      <DetailList
        items={[
          ['Name', info.name],
          ['Phone', info.phone],
          ['Email', info.email],
        ]}
      />
      <Sheet open={isEditing} onClose={() => setIsEditing(false)} title="Edit your details">
        <form onSubmit={save} className="space-y-4">
          <TextField label="Name" name="name" defaultValue={info.name} required pattern=".*\S.*" autoComplete="name" />
          <TextField
            label="Phone"
            name="phone"
            type="tel"
            defaultValue={info.phone}
            required
            pattern="(\+91[ ]?)?[6-9][0-9]{4}[ ]?[0-9]{5}"
            title="Enter a 10-digit Indian mobile number"
            autoComplete="tel"
          />
          <TextField label="Email" name="email" type="email" defaultValue={info.email} required autoComplete="email" />
          <Button type="submit" className="w-full">
            Save details
          </Button>
        </form>
      </Sheet>
    </Card>
  )
}
