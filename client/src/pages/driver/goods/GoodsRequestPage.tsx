import { useState, type FormEvent } from 'react'
import { ExternalLink, PackageX } from 'lucide-react'
import { useNavigate, useParams } from 'react-router-dom'
import { GoodsPriceDetails } from '@/components/goods/GoodsPriceDetails'
import { GoodsStatusBadge } from '@/components/goods/GoodsStatusBadge'
import { Badge } from '@/components/ui/Badge'
import { Button, ButtonLink } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { ConfirmSheet } from '@/components/ui/ConfirmSheet'
import { DetailList } from '@/components/ui/DetailList'
import { FieldMessage } from '@/components/ui/FieldMessage'
import { PageHeader } from '@/components/ui/PageHeader'
import { SelectField } from '@/components/ui/SelectField'
import { SkeletonList } from '@/components/ui/Skeleton'
import { ErrorState, StateMessage } from '@/components/ui/StateMessage'
import { TextAreaField } from '@/components/ui/TextAreaField'
import { TextField } from '@/components/ui/TextField'
import {
  useAcceptGoodsRequest,
  useDeclineGoodsRequest,
  useGoodsRequest,
  useGoodsVehicles,
  useSubmitGoodsQuote,
  useWithdrawGoodsQuote,
} from '@/hooks/useGoods'
import { PageContainer } from '@/layouts/PageContainer'
import { formatDateTime } from '@/lib/dateTime'
import { formatRupees } from '@/lib/format'
import { getAreaName, getDistrictName } from '@/lib/goods'
import { getDriverFileUrl } from '@/services/goods.service'
import { useUiStore } from '@/stores/ui.store'
import type { GoodsRequest, GoodsVehicle } from '@/types/goods'

export function GoodsRequestPage() {
  const { code = '' } = useParams()
  const requestQuery = useGoodsRequest(code)
  const vehiclesQuery = useGoodsVehicles()
  const error = requestQuery.error ?? vehiclesQuery.error

  return (
    <PageContainer>
      <PageHeader title="Goods request" description={code} backTo="/driver/goods/requests" />
      {error ? (
        <ErrorState
          error={error}
          onRetry={() => {
            void requestQuery.refetch()
            void vehiclesQuery.refetch()
          }}
        />
      ) : !requestQuery.data || !vehiclesQuery.data ? (
        <SkeletonList count={3} itemClassName="h-40" />
      ) : (
        <RequestDetails request={requestQuery.data} vehicles={vehiclesQuery.data} />
      )}
    </PageContainer>
  )
}

function RequestDetails({ request, vehicles }: { request: GoodsRequest; vehicles: GoodsVehicle[] }) {
  const showToast = useUiStore((state) => state.showToast)
  const eligibleVehicles = vehicles.filter(
    (v) =>
      v.status === 'approved' &&
      v.category === request.vehicleCategory.key &&
      v.maxLoadKg >= request.goods.weightKg,
  )
  const [openingId, setOpeningId] = useState<string>()

  async function openPhoto(fileId: string) {
    setOpeningId(fileId)
    const tab = window.open('', '_blank', 'noopener,noreferrer')
    try {
      const { url } = await getDriverFileUrl(request.id, fileId)
      if (tab) tab.location.href = url
      else window.open(url, '_blank', 'noopener,noreferrer')
    } catch (err) {
      tab?.close()
      showToast(err instanceof Error ? err.message : 'Could not open photo')
    } finally {
      setOpeningId(undefined)
    }
  }

  return (
    <div className="space-y-4">
      <Card
        title={`${getAreaName(request.pickup)} → ${getAreaName(request.delivery)}`}
        action={<GoodsStatusBadge status={request.status} />}
      >
        <DetailList
          items={[
            ['Pickup area', `${getAreaName(request.pickup)}${request.pickup.district ? `, ${getDistrictName(request.pickup.district)}` : ''}`],
            ['Delivery area', `${getAreaName(request.delivery)}${request.delivery.district ? `, ${getDistrictName(request.delivery.district)}` : ''}`],
            ['Pickup time', formatDateTime(request.pickupAt)],
            ['Vehicle type', request.vehicleCategory.name],
            ['Weight', `${request.goods.weightKg} kg`],
            ['Items', String(request.goods.itemCount)],
            ['Loading help', request.loadingAssistance ? 'Requested' : 'No'],
            ['Unloading help', request.unloadingAssistance ? 'Requested' : 'No'],
          ]}
        />
        <p className="mt-4 border-t border-line pt-4 text-sm">{request.goods.description}</p>
        <p className="mt-2 text-xs text-muted">
          Exact address, contact details and handling instructions are shown once the job is assigned to you.
        </p>
      </Card>

      {request.goods.photoIds.length > 0 && (
        <Card title="Goods photos">
          <div className="flex flex-wrap gap-2">
            {request.goods.photoIds.map((fileId, index) => (
              <Button
                key={fileId}
                type="button"
                variant="secondary"
                loading={openingId === fileId}
                onClick={() => void openPhoto(fileId)}
              >
                <ExternalLink className="size-4" aria-hidden />
                Photo {index + 1}
              </Button>
            ))}
          </div>
        </Card>
      )}

      <Card title="Price">
        <GoodsPriceDetails price={request.price} />
      </Card>

      {eligibleVehicles.length === 0 ? (
        <StateMessage
          icon={PackageX}
          title="No matching approved vehicle"
          body={`Add or approve a ${request.vehicleCategory.name} vehicle carrying at least ${request.goods.weightKg} kg.`}
        >
          <ButtonLink to="/driver/goods" variant="secondary">
            Manage goods vehicles
          </ButtonLink>
        </StateMessage>
      ) : request.pricingMode === 'fixed' ? (
        <FixedActions request={request} vehicles={eligibleVehicles} />
      ) : (
        <QuoteActions request={request} vehicles={eligibleVehicles} />
      )}
    </div>
  )
}

function FixedActions({ request, vehicles }: { request: GoodsRequest; vehicles: GoodsVehicle[] }) {
  const navigate = useNavigate()
  const showToast = useUiStore((state) => state.showToast)
  const [vehicleId, setVehicleId] = useState(vehicles[0]!.id)
  const [declineOpen, setDeclineOpen] = useState(false)
  const accept = useAcceptGoodsRequest()
  const decline = useDeclineGoodsRequest()

  return (
    <Card title="Respond to request">
      <SelectField
        label="Vehicle"
        value={vehicleId}
        onChange={(e) => setVehicleId(e.target.value)}
        options={vehicles.map((v) => ({
          value: v.id,
          label: `${v.model} (${v.registration}, ${v.maxLoadKg} kg)`,
        }))}
      />
      <FieldMessage error={accept.error?.message} />
      <div className="mt-4 grid grid-cols-2 gap-3">
        <Button type="button" variant="danger" onClick={() => setDeclineOpen(true)}>
          Decline
        </Button>
        <Button
          type="button"
          loading={accept.isPending}
          onClick={() =>
            accept.mutate(
              { code: request.id, vehicleId },
              {
                onSuccess: () => {
                  showToast('Job accepted')
                  void navigate(`/driver/goods/jobs/${request.id}`, { replace: true })
                },
              },
            )
          }
        >
          Accept job
        </Button>
      </div>
      <ConfirmSheet
        open={declineOpen}
        title="Decline this request?"
        body="It will be hidden from your list. Other drivers can still take it."
        confirmLabel="Decline"
        dismissLabel="Keep"
        variant="danger"
        loading={decline.isPending}
        error={decline.error}
        onConfirm={() =>
          decline.mutate(request.id, {
            onSuccess: () => {
              showToast('Request declined')
              void navigate('/driver/goods/requests', { replace: true })
            },
          })
        }
        onClose={() => setDeclineOpen(false)}
      />
    </Card>
  )
}

function QuoteActions({ request, vehicles }: { request: GoodsRequest; vehicles: GoodsVehicle[] }) {
  const showToast = useUiStore((state) => state.showToast)
  const existing = request.quote
  const [vehicleId, setVehicleId] = useState(existing?.vehicleId ?? vehicles[0]!.id)
  const [vehicleFare, setVehicleFare] = useState(existing ? String(existing.vehicleFare) : '')
  const [loadingCharge, setLoadingCharge] = useState(existing ? String(existing.loadingCharge) : '0')
  const [unloadingCharge, setUnloadingCharge] = useState(existing ? String(existing.unloadingCharge) : '0')
  const [validHours, setValidHours] = useState('12')
  const [note, setNote] = useState(existing?.note ?? '')
  const submit = useSubmitGoodsQuote()
  const withdraw = useWithdrawGoodsQuote()

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    submit.mutate(
      {
        code: request.id,
        vehicleId,
        vehicleFare: Number(vehicleFare),
        loadingCharge: request.loadingAssistance ? Number(loadingCharge || 0) : 0,
        unloadingCharge: request.unloadingAssistance ? Number(unloadingCharge || 0) : 0,
        validHours: Number(validHours || 12),
        note: note.trim(),
      },
      { onSuccess: () => showToast(existing ? 'Quote updated' : 'Quote sent') },
    )
  }

  return (
    <Card
      title={existing ? 'Your quote' : 'Send a quote'}
      action={existing && <Badge tone="amber">{formatRupees(existing.total)}</Badge>}
    >
      <form onSubmit={onSubmit} className="space-y-4">
        <SelectField
          label="Vehicle"
          value={vehicleId}
          onChange={(e) => setVehicleId(e.target.value)}
          options={vehicles.map((v) => ({
            value: v.id,
            label: `${v.model} (${v.registration}, ${v.maxLoadKg} kg)`,
          }))}
        />
        <TextField
          label="Vehicle fare (₹)"
          type="number"
          min={1}
          required
          value={vehicleFare}
          onChange={(e) => setVehicleFare(e.target.value)}
        />
        {request.loadingAssistance && (
          <TextField
            label="Loading charge (₹)"
            type="number"
            min={0}
            value={loadingCharge}
            onChange={(e) => setLoadingCharge(e.target.value)}
          />
        )}
        {request.unloadingAssistance && (
          <TextField
            label="Unloading charge (₹)"
            type="number"
            min={0}
            value={unloadingCharge}
            onChange={(e) => setUnloadingCharge(e.target.value)}
          />
        )}
        <TextField
          label="Valid for (hours)"
          type="number"
          min={1}
          max={48}
          value={validHours}
          onChange={(e) => setValidHours(e.target.value)}
        />
        <TextAreaField
          label="Note (optional)"
          maxLength={300}
          value={note}
          onChange={(e) => setNote(e.target.value)}
        />
        <FieldMessage error={submit.error?.message ?? withdraw.error?.message} />
        <div className="flex flex-col gap-2">
          <Button type="submit" loading={submit.isPending} className="w-full">
            {existing ? 'Update quote' : 'Send quote'}
          </Button>
          {existing && (
            <Button
              type="button"
              variant="danger"
              loading={withdraw.isPending}
              onClick={() =>
                withdraw.mutate(request.id, { onSuccess: () => showToast('Quote withdrawn') })
              }
            >
              Withdraw quote
            </Button>
          )}
        </div>
      </form>
    </Card>
  )
}
