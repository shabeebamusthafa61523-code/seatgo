import { useState } from 'react'
import { useParams } from 'react-router-dom'
import { ActionButton } from '@/components/admin/ActionButton'
import { AdminDetails } from '@/components/admin/AdminDetails'
import { DocumentReview } from '@/components/admin/DocumentReview'
import { VerificationBadge } from '@/components/driver/VerificationBadge'
import { VehicleStatusBadge } from '@/components/goods/VehicleStatusBadge'
import { Badge } from '@/components/ui/Badge'
import { Button, ButtonLink } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { ConfirmSheet } from '@/components/ui/ConfirmSheet'
import { DetailList } from '@/components/ui/DetailList'
import { FieldMessage } from '@/components/ui/FieldMessage'
import { PageHeader } from '@/components/ui/PageHeader'
import {
  useAdminGoodsCategories,
  useAdminGoodsProvider,
  useReviewGoodsProvider,
  useReviewGoodsVehicle,
  useSetGoodsSuspension,
} from '@/hooks/useAdminGoods'
import { PageContainer } from '@/layouts/PageContainer'
import { formatFullDate, toTimestamp } from '@/lib/date'
import { describeAreas, formatLoad } from '@/lib/goods'
import { useUiStore } from '@/stores/ui.store'
import type { AdminGoodsProvider, AdminGoodsVehicle } from '@/types/adminGoods'
import type { GoodsDocument } from '@/types/goods'

const formatDate = (iso: string) => formatFullDate(toTimestamp(iso, 0))

export function AdminGoodsProviderPage() {
  const { userId = '' } = useParams()
  const query = useAdminGoodsProvider(userId)

  return (
    <PageContainer wide>
      <PageHeader
        title={query.data?.name ?? 'Goods provider'}
        description="Goods transport provider"
        backTo="/admin/goods/providers"
      />
      <AdminDetails query={query}>{(provider) => <ProviderReview provider={provider} />}</AdminDetails>
    </PageContainer>
  )
}

function ProviderReview({ provider }: { provider: AdminGoodsProvider }) {
  const { licence, vehicles, documents } = provider
  const licenceDocuments = documents.filter(({ kind }) => kind === 'driving_licence')

  return (
    <div className="grid gap-4 lg:grid-cols-2 lg:items-start">
      <div className="space-y-4">
        <VerificationCard provider={provider} />
        <Card title="Provider">
          <DetailList
            items={[
              ['Phone', provider.phone],
              ['Works in', describeAreas(provider) || 'Not chosen'],
              ['Taking jobs now', provider.isAvailable ? 'Yes' : 'No'],
              ['Jobs completed', provider.jobsCompleted.toLocaleString('en-IN')],
            ]}
          />
          <ButtonLink to={`/admin/users/${provider.id}`} variant="secondary" className="mt-4 w-full">
            Open account
          </ButtonLink>
        </Card>
        <Card title="Driving licence">
          {licence ? (
            <DetailList
              items={[
                ['Number', licence.number],
                ['Vehicle class', licence.vehicleClass],
                ['Valid until', formatDate(licence.expiresOn)],
              ]}
            />
          ) : (
            <p className="text-sm text-muted">No licence details yet.</p>
          )}
          <DocumentList documents={licenceDocuments} empty="No licence document sent." />
        </Card>
        <SuspensionCard provider={provider} />
      </div>
      <div className="space-y-4">
        {vehicles.length === 0 ? (
          <Card title="Goods vehicles">
            <p className="text-sm text-muted">This provider has not added a goods vehicle.</p>
          </Card>
        ) : (
          vehicles.map((vehicle) => (
            <VehicleCard
              key={vehicle.id}
              vehicle={vehicle}
              documents={documents.filter(({ goodsVehicleId }) => goodsVehicleId === vehicle.id)}
            />
          ))
        )}
      </div>
    </div>
  )
}

function DocumentList({ documents, empty }: { documents: GoodsDocument[]; empty: string }) {
  return (
    <div className="mt-4 border-t border-line pt-4">
      {documents.length === 0 ? (
        <p className="text-sm text-muted">{empty}</p>
      ) : (
        <ul className="divide-y divide-line">
          {documents.map((document) => (
            <li key={document.id} className="py-4 first:pt-0 last:pb-0">
              <DocumentReview document={document} />
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

function VerificationCard({ provider }: { provider: AdminGoodsProvider }) {
  const { id, verificationStatus: status, verificationNote } = provider
  const showToast = useUiStore((state) => state.showToast)
  const { mutate, isPending, error } = useReviewGoodsProvider()
  // Apart, so that a refused rejection shows only in its own sheet.
  const reject = useReviewGoodsProvider()
  const isVerified = status === 'verified'

  return (
    <Card title="Goods verification" action={<VerificationBadge status={status} />}>
      <p className="text-sm text-muted">
        {status === 'pending'
          ? 'Approve the licence document and at least one goods vehicle first.'
          : isVerified
            ? 'This provider can take goods jobs with approved vehicles.'
            : 'This provider has to ask for verification before you can approve them.'}
      </p>
      {verificationNote && <p className="mt-3 text-[15px]">{verificationNote}</p>}
      <FieldMessage error={error?.message} />
      {(status === 'pending' || isVerified) && (
        <div className="mt-4 grid grid-cols-2 gap-3">
          <ActionButton
            label={isVerified ? 'Withdraw verification' : 'Reject provider'}
            title={isVerified ? 'Withdraw goods verification?' : 'Reject this provider?'}
            body="They will see your reason and cannot take new goods jobs until they are verified. Taxi rides are not affected."
            confirmLabel={isVerified ? 'Withdraw' : 'Reject'}
            doneMessage={isVerified ? 'Verification withdrawn' : 'Provider rejected'}
            onConfirm={(reason) => reject.mutateAsync({ id, reason })}
          />
          {!isVerified && (
            <Button
              loading={isPending}
              onClick={() => mutate({ id }, { onSuccess: () => showToast('Provider verified') })}
            >
              Verify provider
            </Button>
          )}
        </div>
      )}
    </Card>
  )
}

function SuspensionCard({ provider: { id, isSuspended, suspensionReason } }: { provider: AdminGoodsProvider }) {
  const [isLifting, setIsLifting] = useState(false)
  const showToast = useUiStore((state) => state.showToast)
  const { mutate, mutateAsync, isPending, error, reset } = useSetGoodsSuspension()

  return (
    <Card title="Goods jobs" action={isSuspended && <Badge tone="red">Suspended</Badge>}>
      {isSuspended ? (
        <>
          {suspensionReason && <p className="text-[15px]">{suspensionReason}</p>}
          <Button
            variant="secondary"
            className="mt-4 w-full"
            onClick={() => {
              reset()
              setIsLifting(true)
            }}
          >
            Lift suspension
          </Button>
          <ConfirmSheet
            open={isLifting}
            title="Lift this suspension?"
            body="They can take goods jobs again if they are verified."
            confirmLabel="Lift it"
            dismissLabel="Go back"
            variant="primary"
            loading={isPending}
            error={error}
            onConfirm={() =>
              mutate(
                { id },
                {
                  onSuccess: () => {
                    setIsLifting(false)
                    showToast('Suspension lifted')
                  },
                },
              )
            }
            onClose={() => setIsLifting(false)}
          />
        </>
      ) : (
        <>
          <p className="mb-4 text-sm text-muted">
            Suspending stops new goods jobs only. Jobs under way stay in place, and so do taxi rides
            and the account.
          </p>
          <ActionButton
            label="Suspend from goods jobs"
            title="Suspend from goods jobs?"
            body="They will see your reason and get no new goods jobs."
            confirmLabel="Suspend"
            doneMessage="Provider suspended"
            className="w-full"
            onConfirm={(reason) => mutateAsync({ id, reason })}
          />
        </>
      )}
    </Card>
  )
}

function VehicleCard({
  vehicle,
  documents,
}: {
  vehicle: AdminGoodsVehicle
  documents: GoodsDocument[]
}) {
  const { id, revision, status, insuredUntil, photos } = vehicle
  const categories = useAdminGoodsCategories().data ?? []
  const showToast = useUiStore((state) => state.showToast)
  const { mutate, isPending, error } = useReviewGoodsVehicle()
  const reject = useReviewGoodsVehicle()
  const isApproved = status === 'approved'
  // Approving again is how a renewed insurance starts to count.
  const hasNewerInsurance = documents.some(
    ({ kind, status: checked, expiresOn }) =>
      kind === 'insurance' && checked === 'approved' && (expiresOn ?? '') > (insuredUntil ?? ''),
  )

  return (
    <Card title={vehicle.registration} action={<VehicleStatusBadge vehicle={vehicle} />}>
      <DetailList
        items={[
          ['Model', vehicle.model],
          ['Type', categories.find(({ key }) => key === vehicle.category)?.name ?? vehicle.category],
          ['Maximum load', formatLoad(vehicle.maxLoadKg)],
          ...(insuredUntil ? [['Insured until', formatDate(insuredUntil)] as [string, string]] : []),
        ]}
      />
      {photos.length > 0 && (
        <ul className="mt-4 grid grid-cols-3 gap-3">
          {photos.map(({ id: photoId, url }, index) => (
            <li key={photoId}>
              {url ? (
                <a href={url} target="_blank" rel="noreferrer">
                  <img
                    src={url}
                    alt={`${vehicle.registration}, photo ${index + 1}`}
                    className="aspect-4/3 w-full rounded-xl object-cover"
                  />
                </a>
              ) : (
                <p className="text-sm text-muted">Photo no longer available</p>
              )}
            </li>
          ))}
        </ul>
      )}
      <DocumentList documents={documents} empty="No papers sent for this vehicle." />
      <div className="mt-4 border-t border-line pt-4">
        {vehicle.rejectionReason && <p className="mb-3 text-[15px]">{vehicle.rejectionReason}</p>}
        {!isApproved && (
          <p className="text-sm text-muted">
            Approve its registration and a current insurance document first.
          </p>
        )}
        {isApproved && hasNewerInsurance && (
          <p className="text-sm text-muted">
            A newer insurance document is approved. Approve the vehicle again to use its end date.
          </p>
        )}
        <FieldMessage error={error?.message} />
        <div className="mt-3 grid grid-cols-2 gap-3">
          {status !== 'rejected' && (
            <ActionButton
              label="Reject vehicle"
              title={`Reject ${vehicle.registration}?`}
              body="The provider will see your reason and cannot use this vehicle for new goods jobs."
              confirmLabel="Reject"
              doneMessage="Vehicle rejected"
              onConfirm={(reason) => reject.mutateAsync({ id, revision, reason })}
            />
          )}
          {(!isApproved || hasNewerInsurance) && (
            <Button
              loading={isPending}
              onClick={() => mutate({ id, revision }, { onSuccess: () => showToast('Vehicle approved') })}
            >
              {isApproved ? 'Approve again' : 'Approve vehicle'}
            </Button>
          )}
        </div>
      </div>
    </Card>
  )
}
