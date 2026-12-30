import { useState } from 'react'
import { AreaPicker } from '@/components/goods/AreaPicker'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { FieldMessage } from '@/components/ui/FieldMessage'
import { Sheet } from '@/components/ui/Sheet'
import { useUpdateAreas } from '@/hooks/useGoods'
import { describeAreas } from '@/lib/goods'
import { useUiStore } from '@/stores/ui.store'
import type { GoodsProvider, OperatingAreas } from '@/types/goods'

export function AreasCard({ provider }: { provider: GoodsProvider }) {
  const { operatingDistricts, operatingPlaces } = provider
  const showToast = useUiStore((state) => state.showToast)
  const [draft, setDraft] = useState<OperatingAreas | null>(null)
  const { mutate, isPending, error, reset } = useUpdateAreas()
  const isEmpty = draft !== null && draft.operatingDistricts.length + draft.operatingPlaces.length === 0

  function edit() {
    reset()
    setDraft({ operatingDistricts, operatingPlaces })
  }

  function save() {
    if (!draft) return
    mutate(draft, {
      onSuccess: () => {
        setDraft(null)
        showToast('Operating areas saved')
      },
    })
  }

  return (
    <Card
      title="Operating areas"
      action={
        <button
          type="button"
          aria-label="Edit operating areas"
          onClick={edit}
          className="-my-2 min-h-11 px-2 text-sm font-bold text-primary-dark hover:underline"
        >
          Edit
        </button>
      }
    >
      <p className="text-sm text-muted">
        {describeAreas(provider) || 'Choose where you pick goods up.'}
      </p>
      <Sheet open={draft !== null} onClose={() => setDraft(null)} title="Operating areas">
        {draft && (
          <>
            <AreaPicker value={draft} onChange={setDraft} />
            <FieldMessage error={isEmpty ? 'Choose at least one area' : error?.message} />
            <Button className="mt-5 w-full" loading={isPending} disabled={isEmpty} onClick={save}>
              Save areas
            </Button>
          </>
        )}
      </Sheet>
    </Card>
  )
}
