import { useState } from 'react'
import { useParams } from 'react-router-dom'
import { AdminDetails } from '@/components/admin/AdminDetails'
import { DocumentReview } from '@/components/admin/DocumentReview'
import { ReasonSheet } from '@/components/admin/ReasonSheet'
import { VerificationBadge } from '@/components/driver/VerificationBadge'
import { Badge } from '@/components/ui/Badge'
import { Button, ButtonLink } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { DetailList } from '@/components/ui/DetailList'
import { FieldMessage } from '@/components/ui/FieldMessage'
import { PageHeader } from '@/components/ui/PageHeader'
import { useAdminDriver, useReviewDriver } from '@/hooks/useAdmin'
import { PageContainer } from '@/layouts/PageContainer'
import { formatFullDate, toTimestamp } from '@/lib/date'
import { pluralize } from '@/lib/format'
import { useUiStore } from '@/stores/ui.store'
import type { AdminDriver } from '@/types/admin'

const formatDate = (iso: string) => formatFullDate(toTimestamp(iso, 0))

export function AdminDriverPage() {
  const { userId = '' } = useParams()
  const query = useAdminDriver(userId)

  return (
    <PageContainer wide>
      <PageHeader title={query.data?.name ?? 'Driver'} backTo="/admin/drivers" />
      <AdminDetails query={query}>{(driver) => <DriverReview driver={driver} />}</AdminDetails>
    </PageContainer>
  )
}

function DriverReview({ driver }: { driver: AdminDriver }) {
  const { licence, vehicles, documents } = driver

  return (
    <div className="grid gap-4 lg:grid-cols-2 lg:items-start">
      <div className="space-y-4">
        <Decision driver={driver} />
        <Card title="Driving licence">
          {licence ? (
            <DetailList
              items={[
                ['Number', licence.number],
                ['Vehicle class', licence.vehicleClass],
                ['Valid until', formatDate(licence.expiresOn)],
                ['Driving for', pluralize(driver.yearsDriving, 'year')],
              ]}
            />
          ) : (
            <p className="text-sm text-muted">No licence details yet.</p>
          )}
        </Card>
        <Card title="Vehicles">
          {vehicles.length === 0 ? (
            <p className="text-sm text-muted">No vehicles yet.</p>
          ) : (
            <ul className="divide-y divide-line">
              {vehicles.map((vehicle) => (
                <li key={vehicle.id} className="flex items-center justify-between gap-3 py-3">
                  <span className="min-w-0">
                    <span className="block font-semibold">{vehicle.registration}</span>
                    <span className="block text-sm text-muted">
                      {vehicle.colour} {vehicle.model}, {vehicle.type}, {vehicle.capacity} seats
                    </span>
                  </span>
                  <Badge tone={vehicle.isApproved ? 'green' : 'amber'}>
                    {vehicle.isApproved ? 'Approved' : 'Not approved'}
                  </Badge>
                </li>
              ))}
            </ul>
          )}
        </Card>
        <ButtonLink to={`/admin/users/${driver.id}`} variant="secondary" className="w-full">
          Open account
        </ButtonLink>
      </div>
      <Card title="Documents">
        {documents.length === 0 ? (
          <p className="text-sm text-muted">This driver has not sent any documents.</p>
        ) : (
          <ul className="divide-y divide-line">
            {documents.map((document) => (
              <li key={document.id} className="py-4 first:pt-0 last:pb-0">
                <DocumentReview document={document} />
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  )
}

function Decision({ driver }: { driver: AdminDriver }) {
  const [isRejecting, setIsRejecting] = useState(false)
  const showToast = useUiStore((state) => state.showToast)
  const { mutate, isPending, error, reset } = useReviewDriver()
  const { id, verificationStatus: status, verificationNote } = driver
  const canReject = status === 'pending' || status === 'verified'

  const decide = (reason?: string) =>
    mutate(
      { id, reason },
      {
        onSuccess: () => {
          setIsRejecting(false)
          showToast(reason === undefined ? 'Driver verified' : 'Verification refused')
        },
      },
    )

  return (
    <Card title="Verification" action={<VerificationBadge status={status} />}>
      <p className="text-sm text-muted">
        {status === 'pending'
          ? 'Approve the licence and at least one vehicle registration first.'
          : status === 'verified'
            ? 'This driver can post rides with approved vehicles.'
            : 'This driver has to ask for verification before you can approve them.'}
      </p>
      {verificationNote && <p className="mt-3 text-[15px]">{verificationNote}</p>}
      <FieldMessage error={isRejecting ? undefined : error?.message} />
      {canReject && (
        <div className="mt-4 grid grid-cols-2 gap-3">
          <Button
            variant="danger"
            disabled={isPending}
            onClick={() => {
              reset()
              setIsRejecting(true)
            }}
          >
            {status === 'verified' ? 'Withdraw' : 'Reject'}
          </Button>
          {status === 'pending' && (
            <Button loading={isPending && !isRejecting} onClick={() => decide()}>
              Verify driver
            </Button>
          )}
        </div>
      )}
      <ReasonSheet
        open={isRejecting}
        title={status === 'verified' ? 'Withdraw verification?' : 'Reject this driver?'}
        body="The driver will see your reason and cannot post rides until they are verified."
        confirmLabel={status === 'verified' ? 'Withdraw' : 'Reject'}
        loading={isPending}
        error={error}
        onConfirm={decide}
        onClose={() => setIsRejecting(false)}
      />
    </Card>
  )
}
