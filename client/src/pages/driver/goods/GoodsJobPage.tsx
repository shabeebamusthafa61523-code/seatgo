import { useRef, useState } from 'react'
import { ExternalLink, FileUp } from 'lucide-react'
import { useParams } from 'react-router-dom'
import { ReasonSheet } from '@/components/admin/ReasonSheet'
import { GoodsHistory } from '@/components/goods/GoodsHistory'
import { GoodsPriceDetails } from '@/components/goods/GoodsPriceDetails'
import { GoodsStatusBadge } from '@/components/goods/GoodsStatusBadge'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { DetailList } from '@/components/ui/DetailList'
import { FieldMessage } from '@/components/ui/FieldMessage'
import { PageHeader } from '@/components/ui/PageHeader'
import { SkeletonList } from '@/components/ui/Skeleton'
import { ErrorState } from '@/components/ui/StateMessage'
import { TextAreaField } from '@/components/ui/TextAreaField'
import { TextField } from '@/components/ui/TextField'
import {
  useAddGoodsProof,
  useCancelGoodsJob,
  useGoodsJob,
  useSetGoodsJobStatus,
} from '@/hooks/useGoods'
import { PageContainer } from '@/layouts/PageContainer'
import { formatDateTime } from '@/lib/dateTime'
import { getAreaName } from '@/lib/goods'
import { getDriverFileUrl } from '@/services/goods.service'
import { uploadFile } from '@/services/upload.service'
import { useUiStore } from '@/stores/ui.store'
import type { GoodsJob, GoodsStatus } from '@/types/goods'

const NEXT_STEP: Partial<Record<GoodsStatus, { status: GoodsStatus; label: string }>> = {
  confirmed: { status: 'driver_assigned', label: 'Confirm assignment' },
  driver_assigned: { status: 'driver_arrived', label: 'Mark arrived at pickup' },
  driver_arrived: { status: 'goods_picked_up', label: 'Mark goods picked up' },
  goods_picked_up: { status: 'in_transit', label: 'Start transit' },
}

const CAN_CANCEL: ReadonlySet<GoodsStatus> = new Set([
  'confirmed',
  'driver_assigned',
  'driver_arrived',
])

export function GoodsJobPage() {
  const { code = '' } = useParams()
  const query = useGoodsJob(code)

  return (
    <PageContainer>
      <PageHeader title="Goods job" description={code} backTo="/driver/goods/jobs" />
      {query.error ? (
        <ErrorState error={query.error} onRetry={query.refetch} />
      ) : !query.data ? (
        <SkeletonList count={3} itemClassName="h-44" />
      ) : (
        <JobDetails job={query.data} />
      )}
    </PageContainer>
  )
}

function JobDetails({ job }: { job: GoodsJob }) {
  const showToast = useUiStore((state) => state.showToast)
  const statusMutation = useSetGoodsJobStatus()
  const proofMutation = useAddGoodsProof()
  const cancelMutation = useCancelGoodsJob()
  const fileRef = useRef<HTMLInputElement>(null)
  const [deliveryCode, setDeliveryCode] = useState('')
  const [proofNote, setProofNote] = useState(job.proof.note)
  const [isUploading, setIsUploading] = useState(false)
  const [cancelOpen, setCancelOpen] = useState(false)
  const [openingId, setOpeningId] = useState<string>()

  const next = NEXT_STEP[job.status]
  const canUploadProof = job.status === 'in_transit' || job.status === 'delivered'
  const canCancel = CAN_CANCEL.has(job.status)

  async function openFile(fileId: string) {
    setOpeningId(fileId)
    const tab = window.open('', '_blank', 'noopener,noreferrer')
    try {
      const { url } = await getDriverFileUrl(job.id, fileId)
      if (tab) tab.location.href = url
      else window.open(url, '_blank', 'noopener,noreferrer')
    } catch (err) {
      tab?.close()
      showToast(err instanceof Error ? err.message : 'Could not open file')
    } finally {
      setOpeningId(undefined)
    }
  }

  async function onUploadProof(file: File | undefined) {
    if (!file) return
    setIsUploading(true)
    try {
      const uploaded = await uploadFile(file, 'delivery_proof')
      await proofMutation.mutateAsync({
        code: job.id,
        photoIds: [uploaded.id],
        note: proofNote.trim(),
      })
      showToast('Proof photo uploaded')
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not upload proof photo')
    } finally {
      setIsUploading(false)
      if (fileRef.current) fileRef.current.value = ''
    }
  }

  return (
    <div className="space-y-4">
      <Card
        title={`${getAreaName(job.pickup)} → ${getAreaName(job.delivery)}`}
        action={<GoodsStatusBadge status={job.status} />}
      >
        <DetailList
          items={[
            ['Customer', job.customer.name],
            ...(job.customer.phone ? ([['Phone', job.customer.phone]] as [string, string][]) : []),
            ['Pickup', job.pickup.address ?? getAreaName(job.pickup)],
            ['Delivery', job.delivery.address ?? getAreaName(job.delivery)],
            ['Pickup time', formatDateTime(job.pickupAt)],
            ['Goods', `${job.goods.description} (${job.goods.weightKg} kg)`],
            ...(job.vehicle ? ([['Vehicle', `${job.vehicle.model}, ${job.vehicle.registration}`]] as [string, string][]) : []),
          ]}
        />
        {job.instructions && (
          <p className="mt-4 border-t border-line pt-4 text-sm">
            <span className="mb-1 block text-xs font-semibold text-muted">Instructions</span>
            {job.instructions}
          </p>
        )}
      </Card>

      <Card title="Price">
        <GoodsPriceDetails price={job.price} />
      </Card>

      {next && (
        <Card title="Update status">
          <FieldMessage error={statusMutation.error?.message} />
          <Button
            type="button"
            loading={statusMutation.isPending}
            className="w-full"
            onClick={() =>
              statusMutation.mutate(
                { code: job.id, status: next.status },
                { onSuccess: () => showToast('Status updated') },
              )
            }
          >
            {next.label}
          </Button>
        </Card>
      )}

      {canUploadProof && (
        <Card title="Delivery proof">
          <p className="text-sm text-muted">
            Upload a delivery photo, or enter the customer’s 6-digit delivery code to mark this job delivered.
          </p>
          <div className="mt-3 space-y-3">
            <TextAreaField
              label="Delivery note (optional)"
              maxLength={300}
              value={proofNote}
              onChange={(e) => setProofNote(e.target.value)}
            />
            <input
              ref={fileRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="hidden"
              onChange={(e) => void onUploadProof(e.target.files?.[0])}
            />
            <Button
              type="button"
              variant="secondary"
              loading={isUploading || proofMutation.isPending}
              className="w-full"
              onClick={() => fileRef.current?.click()}
            >
              <FileUp className="size-4" aria-hidden />
              Upload proof photo ({job.proof.photoIds.length}/5)
            </Button>
            {job.proof.photoIds.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {job.proof.photoIds.map((fileId, index) => (
                  <Button
                    key={fileId}
                    type="button"
                    variant="secondary"
                    loading={openingId === fileId}
                    onClick={() => void openFile(fileId)}
                  >
                    <ExternalLink className="size-4" aria-hidden />
                    Proof {index + 1}
                  </Button>
                ))}
              </div>
            )}
            {job.status === 'in_transit' && (
              <>
                <TextField
                  label="Delivery code (if no photo)"
                  inputMode="numeric"
                  maxLength={6}
                  placeholder="6-digit code from customer"
                  value={deliveryCode}
                  onChange={(e) => setDeliveryCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                />
                <FieldMessage error={statusMutation.error?.message ?? proofMutation.error?.message} />
                <Button
                  type="button"
                  loading={statusMutation.isPending}
                  className="w-full"
                  disabled={!job.proof.photoIds.length && deliveryCode.length !== 6}
                  onClick={() =>
                    statusMutation.mutate(
                      {
                        code: job.id,
                        status: 'delivered',
                        deliveryCode: deliveryCode.length === 6 ? deliveryCode : undefined,
                      },
                      { onSuccess: () => showToast('Marked as delivered') },
                    )
                  }
                >
                  Mark delivered
                </Button>
              </>
            )}
          </div>
        </Card>
      )}

      <Card title="History">
        <GoodsHistory history={job.history} />
      </Card>

      {canCancel && (
        <>
          <Button type="button" variant="danger" className="w-full" onClick={() => setCancelOpen(true)}>
            Cancel job
          </Button>
          <ReasonSheet
            open={cancelOpen}
            title="Cancel this job?"
            body="The booking will reopen for other eligible drivers. You will not be offered it again."
            confirmLabel="Cancel job"
            loading={cancelMutation.isPending}
            error={cancelMutation.error}
            onConfirm={(reason) =>
              cancelMutation.mutate(
                { code: job.id, reason: reason ?? 'Driver cancelled before pickup' },
                {
                  onSuccess: () => {
                    setCancelOpen(false)
                    showToast('Job cancelled and reopened for others')
                  },
                },
              )
            }
            onClose={() => setCancelOpen(false)}
          />
        </>
      )}
    </div>
  )
}
