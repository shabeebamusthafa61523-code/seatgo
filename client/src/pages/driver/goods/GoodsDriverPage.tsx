import { useState } from 'react'
import { Truck } from 'lucide-react'
import { LicenceCard } from '@/components/driver/LicenceCard'
import { AreaPicker } from '@/components/goods/AreaPicker'
import { AreasCard } from '@/components/goods/AreasCard'
import { AvailabilityCard } from '@/components/goods/AvailabilityCard'
import { DocumentRow } from '@/components/goods/DocumentRow'
import { GoodsVehiclesCard } from '@/components/goods/GoodsVehiclesCard'
import { GoodsVerificationCard } from '@/components/goods/GoodsVerificationCard'
import { Button, ButtonLink } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { FieldMessage } from '@/components/ui/FieldMessage'
import { PageHeader } from '@/components/ui/PageHeader'
import { SkeletonList } from '@/components/ui/Skeleton'
import { ErrorState } from '@/components/ui/StateMessage'
import {
  useGoodsDocuments,
  useGoodsProvider,
  useGoodsVehicles,
  useRegisterProvider,
  useUploadLicence,
} from '@/hooks/useGoods'
import { PageContainer } from '@/layouts/PageContainer'
import { findLicenceDocument } from '@/lib/goods'
import { useUiStore } from '@/stores/ui.store'
import type { GoodsProvider, OperatingAreas } from '@/types/goods'

/** A driver's goods transport side: registration first, then everything about it. */
export function GoodsDriverPage() {
  const { data: provider, error, refetch } = useGoodsProvider()

  return (
    <PageContainer wide={Boolean(provider)}>
      <PageHeader
        title="Goods transport"
        description="Carry goods with your own vehicle"
        backTo="/driver/profile"
      />
      {error ? (
        <ErrorState error={error} onRetry={refetch} />
      ) : provider === undefined ? (
        <SkeletonList count={3} itemClassName="h-40" />
      ) : provider === null ? (
        <Registration />
      ) : (
        <Provider provider={provider} />
      )}
    </PageContainer>
  )
}

function Registration() {
  const showToast = useUiStore((state) => state.showToast)
  const { mutate, isPending, error } = useRegisterProvider()
  const [areas, setAreas] = useState<OperatingAreas>({ operatingDistricts: [], operatingPlaces: [] })
  const isEmpty = areas.operatingDistricts.length + areas.operatingPlaces.length === 0

  return (
    <div className="space-y-4">
      <Card>
        <div className="flex items-start gap-4">
          <span className="grid size-12 shrink-0 place-items-center rounded-full bg-mint text-primary">
            <Truck className="size-6" aria-hidden />
          </span>
          <div>
            <h2 className="font-bold">Register as a goods transport provider</h2>
            <p className="mt-1 text-sm text-muted">
              Choose where you work, then add your vehicle and its papers. SeatGo checks them before
              you can take jobs. Your taxi rides are not affected.
            </p>
          </div>
        </div>
      </Card>
      <Card title="Where do you pick goods up?">
        <AreaPicker value={areas} onChange={setAreas} />
      </Card>
      <div>
        <Button
          className="min-h-14 w-full text-base"
          loading={isPending}
          disabled={isEmpty}
          onClick={() =>
            mutate(areas, { onSuccess: () => showToast('Registered. Now add your vehicle') })
          }
        >
          Register
        </Button>
        <FieldMessage
          hint={isEmpty ? 'Choose at least one area to continue' : undefined}
          error={error?.message}
        />
      </div>
    </div>
  )
}

function Provider({ provider }: { provider: GoodsProvider }) {
  const vehicles = useGoodsVehicles()
  const documents = useGoodsDocuments()
  const { mutateAsync: uploadLicence } = useUploadLicence()
  const error = vehicles.error ?? documents.error

  if (error) {
    return (
      <ErrorState
        error={error}
        onRetry={() => {
          void vehicles.refetch()
          void documents.refetch()
        }}
      />
    )
  }
  if (!vehicles.data || !documents.data) return <SkeletonList count={3} itemClassName="h-40" />

  return (
    <div className="grid gap-4 lg:grid-cols-2 lg:items-start">
      <div className="space-y-4">
        <GoodsVerificationCard
          provider={provider}
          vehicles={vehicles.data}
          documents={documents.data}
        />
        <div className="grid grid-cols-2 gap-3">
          <ButtonLink to="/driver/goods/requests" variant="secondary">
            Open requests
          </ButtonLink>
          <ButtonLink to="/driver/goods/jobs" variant="secondary">
            My jobs
          </ButtonLink>
        </div>
        <AvailabilityCard provider={provider} />
        <AreasCard provider={provider} />
      </div>
      <div className="space-y-4">
        <GoodsVehiclesCard vehicles={vehicles.data} />
        <LicenceCard
          licence={provider.licence}
          isVerified={provider.verificationStatus === 'verified'}
        />
        {provider.licence && (
          <Card>
            <ul>
              <DocumentRow
                label="Driving licence document"
                document={findLicenceDocument(documents.data, provider.licence)}
                onUpload={(file) => uploadLicence(file)}
              />
            </ul>
          </Card>
        )}
      </div>
    </div>
  )
}
