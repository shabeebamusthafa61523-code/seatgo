import { useState, type FormEvent } from 'react'
import { Truck } from 'lucide-react'
import { useNavigate, useParams } from 'react-router-dom'
import { Button, ButtonLink } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { PageHeader } from '@/components/ui/PageHeader'
import { SkeletonList } from '@/components/ui/Skeleton'
import { ErrorState, StateMessage } from '@/components/ui/StateMessage'
import { Switch } from '@/components/ui/Switch'
import { TextField } from '@/components/ui/TextField'
import {
  useAdminGoodsCategories,
  useCreateGoodsCategory,
  useUpdateGoodsCategory,
} from '@/hooks/useAdminGoods'
import { PageContainer } from '@/layouts/PageContainer'
import { getFieldErrors, getFormError } from '@/lib/formErrors'
import { getCategoryChanges, toCategoryKey } from '@/lib/goodsCategory'
import { useUiStore } from '@/stores/ui.store'
import type { AdminGoodsCategory, GoodsCategoryFields } from '@/types/adminGoods'

const LIST = '/admin/goods/categories'
const MAX_RUPEES = 10_000_000

/** Adds a vehicle type, or edits the one in the URL. */
export function AdminGoodsCategoryPage() {
  const { categoryKey } = useParams()
  const { data, error, refetch } = useAdminGoodsCategories()
  const category = data?.find(({ key }) => key === categoryKey)

  return (
    <PageContainer>
      <PageHeader title={categoryKey ? (category?.name ?? 'Vehicle type') : 'Add a vehicle type'} backTo={LIST} />
      {error ? (
        <ErrorState error={error} onRetry={refetch} />
      ) : !data ? (
        <SkeletonList count={2} itemClassName="h-64" />
      ) : categoryKey && !category ? (
        <StateMessage icon={Truck} title="Vehicle type not found" body="Check the list of vehicle types.">
          <ButtonLink to={LIST}>All vehicle types</ButtonLink>
        </StateMessage>
      ) : (
        <CategoryForm category={category} />
      )}
    </PageContainer>
  )
}

function CategoryForm({ category }: { category?: AdminGoodsCategory }) {
  const navigate = useNavigate()
  const showToast = useUiStore((state) => state.showToast)
  const [isActive, setIsActive] = useState(category?.isActive ?? true)
  const [hasPrice, setHasPrice] = useState(category?.pricing !== undefined)
  const [nameError, setNameError] = useState<string>()
  const create = useCreateGoodsCategory()
  const update = useUpdateGoodsCategory()
  const error = create.error ?? update.error
  const fields = getFieldErrors(error)
  const { pricing } = category ?? {}

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const text = (name: string) => String(form.get(name) ?? '').trim()
    const amount = (name: string) => (text(name) === '' ? null : Number(text(name)))
    const input: GoodsCategoryFields = {
      name: text('name'),
      description: text('description'),
      isActive,
      sortOrder: Number(text('sortOrder')),
      maxLoadKg: amount('maxLoadKg'),
      pricing: hasPrice
        ? {
            baseFare: Number(text('baseFare')),
            includedKm: Number(text('includedKm')),
            perKm: Number(text('perKm')),
            minimumFare: Number(text('minimumFare')),
          }
        : null,
      loadingCharge: amount('loadingCharge'),
      unloadingCharge: amount('unloadingCharge'),
    }

    setNameError(undefined)
    create.reset()
    update.reset()
    try {
      if (category) {
        const changes = getCategoryChanges(category, input)
        if (Object.keys(changes).length === 0) {
          showToast('Nothing has changed')
          return
        }
        await update.mutateAsync({ key: category.key, changes })
      } else {
        const key = toCategoryKey(input.name)
        // "new" is the address of this page.
        if (!key || key === 'new') {
          setNameError('Use a clear name with English letters or numbers')
          return
        }
        await create.mutateAsync({ key, ...input })
      }
      showToast(category ? 'Vehicle type updated' : 'Vehicle type added')
      await navigate(LIST, { replace: true })
    } catch {
      // Shown in the form.
    }
  }

  const rupees = { type: 'number', inputMode: 'numeric', min: 0, max: MAX_RUPEES, step: 1 } as const

  return (
    <form onSubmit={(event) => void save(event)} className="space-y-4">
      <Card title="Vehicle type">
        <div className="space-y-4">
          <TextField
            label="Name"
            name="name"
            defaultValue={category?.name}
            placeholder="For example, Pickup Truck"
            required
            minLength={2}
            maxLength={60}
            error={nameError ?? fields.name ?? fields.key}
          />
          <TextField
            label="Description (optional)"
            name="description"
            defaultValue={category?.description}
            maxLength={200}
            error={fields.description}
          />
          <TextField
            label="Maximum load in kg (optional)"
            name="maxLoadKg"
            type="number"
            inputMode="numeric"
            min={1}
            max={100_000}
            defaultValue={category?.maxLoadKg}
            hint="Leave empty to use only the limit of each vehicle"
            error={fields.maxLoadKg}
          />
          <TextField
            label="Position in the list"
            name="sortOrder"
            type="number"
            inputMode="numeric"
            min={0}
            max={1000}
            required
            defaultValue={category?.sortOrder ?? 0}
            hint="Lower numbers come first"
            error={fields.sortOrder}
          />
          <Switch
            label="Offered to customers"
            description="Turn off to stop new bookings of this type"
            checked={isActive}
            onChange={setIsActive}
          />
        </div>
      </Card>

      <Card title="Price">
        <Switch
          label="Set a price"
          description="When off, customers ask drivers for quotes"
          checked={hasPrice}
          onChange={setHasPrice}
        />
        {hasPrice && (
          <div className="mt-3 grid gap-4 sm:grid-cols-2">
            <TextField
              label="Base fare in ₹"
              name="baseFare"
              {...rupees}
              required
              defaultValue={pricing?.baseFare}
              error={fields['pricing.baseFare']}
            />
            <TextField
              label="Kilometres in the base fare"
              name="includedKm"
              type="number"
              inputMode="decimal"
              min={0}
              max={5000}
              step="any"
              required
              defaultValue={pricing?.includedKm}
              error={fields['pricing.includedKm']}
            />
            <TextField
              label="₹ for each further km"
              name="perKm"
              type="number"
              inputMode="decimal"
              min={0}
              max={100_000}
              step="any"
              required
              defaultValue={pricing?.perKm}
              error={fields['pricing.perKm']}
            />
            <TextField
              label="Minimum fare in ₹"
              name="minimumFare"
              {...rupees}
              required
              defaultValue={pricing?.minimumFare}
              error={fields['pricing.minimumFare']}
            />
          </div>
        )}
      </Card>

      <Card title="Loading and unloading">
        <p className="mb-4 text-sm text-muted">
          Added to the fare when a customer asks for help. Leave empty if there is no set price: those
          bookings then need quotes.
        </p>
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField
            label="Loading in ₹ (optional)"
            name="loadingCharge"
            {...rupees}
            defaultValue={category?.loadingCharge}
            error={fields.loadingCharge}
          />
          <TextField
            label="Unloading in ₹ (optional)"
            name="unloadingCharge"
            {...rupees}
            defaultValue={category?.unloadingCharge}
            error={fields.unloadingCharge}
          />
        </div>
      </Card>

      {error && getFormError(error) && (
        <p role="alert" className="rounded-card bg-danger-soft p-4 text-sm font-semibold text-danger">
          {getFormError(error)}
        </p>
      )}
      <Button
        type="submit"
        loading={create.isPending || update.isPending}
        className="min-h-14 w-full text-base"
      >
        {category ? 'Save changes' : 'Add vehicle type'}
      </Button>
      {category && (
        <p className="text-center text-sm text-muted">
          New prices apply to new bookings. Agreed prices do not change.
        </p>
      )}
    </form>
  )
}
