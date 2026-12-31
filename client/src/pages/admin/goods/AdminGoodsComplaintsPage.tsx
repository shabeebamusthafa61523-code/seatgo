import { Link } from 'react-router-dom'
import { ActionButton } from '@/components/admin/ActionButton'
import { AdminList } from '@/components/admin/AdminList'
import { ComplaintBadge } from '@/components/admin/badges'
import { Button } from '@/components/ui/Button'
import { FieldMessage } from '@/components/ui/FieldMessage'
import { PageHeader } from '@/components/ui/PageHeader'
import { SelectField } from '@/components/ui/SelectField'
import { useListParams } from '@/hooks/useAdmin'
import { useAdminGoodsComplaints, useUpdateGoodsComplaint } from '@/hooks/useAdminGoods'
import { PageContainer } from '@/layouts/PageContainer'
import { COMPLAINT_LABELS, formatDateTime } from '@/lib/goods'
import { useUiStore } from '@/stores/ui.store'
import type { AdminGoodsComplaint } from '@/types/adminGoods'

const MAX_RESOLUTION = 2000
const STATUSES = [
  { value: 'open', label: 'New' },
  { value: 'in_review', label: 'Being looked at' },
  { value: 'resolved', label: 'Resolved' },
  { value: 'dismissed', label: 'Dismissed' },
  { value: 'all', label: 'Any status' },
]
const LINK = 'inline-flex min-h-11 items-center font-bold text-primary-dark hover:underline'

export function AdminGoodsComplaintsPage() {
  const params = useListParams()
  const status = STATUSES.find(({ value }) => value === params.get('status'))?.value ?? 'open'
  const query = useAdminGoodsComplaints({
    page: params.page,
    status: status === 'all' ? undefined : status,
  })

  return (
    <PageContainer wide>
      <PageHeader title="Goods complaints" description="Oldest first" backTo="/admin/goods" />
      <div className="mb-4 max-w-sm">
        <SelectField
          label="Status"
          options={STATUSES}
          value={status}
          onChange={(event) => params.set({ status: event.target.value })}
        />
      </div>
      <AdminList
        query={query}
        empty="No complaints are in this state."
        onPage={(page) => params.set({ page: String(page) })}
      >
        {(complaint) => <Complaint complaint={complaint} />}
      </AdminList>
    </PageContainer>
  )
}

function Complaint({ complaint }: { complaint: AdminGoodsComplaint }) {
  const { id, category, description, status, resolution, bookingId, reporter, against } = complaint
  const showToast = useUiStore((state) => state.showToast)
  const { mutate, isPending, error } = useUpdateGoodsComplaint()
  // Apart, so that a refused answer shows only in its own sheet.
  const close = useUpdateGoodsComplaint()
  const isClosed = status === 'resolved' || status === 'dismissed'

  return (
    <article className="py-4">
      <div className="flex items-start justify-between gap-3">
        <h2 className="font-bold">{COMPLAINT_LABELS[category]}</h2>
        <ComplaintBadge status={status} />
      </div>
      <p className="text-sm text-muted">{formatDateTime(complaint.createdAt)}</p>
      <p className="mt-2 text-[15px] whitespace-pre-line wrap-break-word">{description}</p>
      <div className="mt-1 flex flex-wrap gap-x-5 text-sm">
        {bookingId && (
          <Link to={`/admin/goods/bookings/${bookingId}`} className={LINK}>
            Booking {bookingId}
          </Link>
        )}
        <Link to={`/admin/users/${reporter.id}`} className={LINK}>
          From {reporter.name}
        </Link>
        {against && (
          <Link to={`/admin/goods/providers/${against.id}`} className={LINK}>
            About {against.name}
          </Link>
        )}
      </div>
      {resolution && (
        <p className="mt-1 text-[15px] whitespace-pre-line wrap-break-word">
          <span className="font-semibold">Answer: </span>
          {resolution}
        </p>
      )}
      {!isClosed && (
        <>
          <FieldMessage error={error?.message} />
          <div className="mt-3 flex flex-wrap gap-3">
            {status === 'open' && (
              <Button
                variant="secondary"
                loading={isPending}
                onClick={() =>
                  mutate(
                    { id, status: 'in_review' },
                    { onSuccess: () => showToast('Marked as being looked at') },
                  )
                }
              >
                Start looking into it
              </Button>
            )}
            <ActionButton
              variant="primary"
              label="Resolve"
              title="Resolve this complaint?"
              body="The customer will see your answer on their booking. A closed complaint cannot be opened again."
              confirmLabel="Resolve"
              doneMessage="Complaint resolved"
              textLabel="Your answer"
              maxLength={MAX_RESOLUTION}
              onConfirm={(text) => close.mutateAsync({ id, status: 'resolved', resolution: text })}
            />
            <ActionButton
              label="Dismiss"
              title="Dismiss this complaint?"
              body="The customer will see your answer on their booking. A closed complaint cannot be opened again."
              confirmLabel="Dismiss"
              doneMessage="Complaint dismissed"
              textLabel="Your answer"
              maxLength={MAX_RESOLUTION}
              onConfirm={(text) => close.mutateAsync({ id, status: 'dismissed', resolution: text })}
            />
          </div>
        </>
      )}
    </article>
  )
}
