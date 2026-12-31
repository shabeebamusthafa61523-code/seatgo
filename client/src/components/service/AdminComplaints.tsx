import { Link } from 'react-router-dom'
import { AdminList } from '@/components/admin/AdminList'
import { ActionForm } from '@/components/service/ActionForm'
import { CaseBadge } from '@/components/service/badges'
import { FilterSelect } from '@/components/service/FilterSelect'
import { useListParams } from '@/hooks/useAdmin'
import { useServiceAction, useServiceQuery } from '@/hooks/useService'
import { formatDateTime } from '@/lib/goods'
import { RESOLUTION, resolutionSchema } from '@/lib/serviceSchemas'
import type { Endpoint } from '@/services/contract'
import type { Page } from '@/types/admin'
import type { AdminComplaint, ComplaintDecision, PageRequest } from '@/types/service'

interface AdminComplaintsProps {
  list: Endpoint<Page<AdminComplaint>, PageRequest>
  update: Endpoint<AdminComplaint, ComplaintDecision>
  categories: Record<string, string>
  /** Address of the booking page, before its code. */
  bookingPath: string
}

const STATUSES = [
  { value: 'open', label: 'New' },
  { value: 'in_review', label: 'Being looked at' },
  { value: 'resolved', label: 'Resolved' },
  { value: 'dismissed', label: 'Dismissed' },
]

/** Complaints of customers and providers, oldest first. */
export function AdminComplaints({ list, update, categories, bookingPath }: AdminComplaintsProps) {
  const params = useListParams()
  const status = params.get('status') ?? 'open'
  const query = useServiceQuery(list, undefined, { page: params.page, status })
  const change = useServiceAction(update)

  return (
    <>
      <FilterSelect
        label="Status"
        options={STATUSES}
        value={status}
        onChange={(value) => params.set({ status: value })}
      />
      <AdminList
        query={query}
        empty="No complaints are in this state."
        onPage={(page) => params.set({ page: String(page) })}
      >
        {(complaint) => {
          const { id, category, description, reference, reporter, against, resolution } = complaint
          const close = (next: 'resolved' | 'dismissed') => ({
            title: next === 'resolved' ? 'Resolve this complaint?' : 'Dismiss this complaint?',
            body: 'They will see your answer. A closed complaint cannot be opened again.',
            doneMessage: next === 'resolved' ? 'Complaint resolved' : 'Complaint dismissed',
            fields: RESOLUTION,
            schema: resolutionSchema,
            onSubmit: ({ resolution: text }: { resolution: string }) =>
              change({ id }, { status: next, resolution: text }),
          })
          return (
            <article className="py-4">
              <div className="flex items-start justify-between gap-3">
                <h2 className="font-bold">{categories[category] ?? category}</h2>
                <CaseBadge status={complaint.status} />
              </div>
              <p className="text-sm text-muted">
                {reporter.name} ({reporter.role}){against && ` about ${against.name}`},{' '}
                {formatDateTime(complaint.createdAt)}
              </p>
              <p className="mt-2 text-[15px] whitespace-pre-line wrap-break-word">{description}</p>
              <Link
                to={`${bookingPath}/${reference}`}
                className="inline-flex min-h-11 items-center text-sm font-bold text-primary-dark hover:underline"
              >
                Open {reference}
              </Link>
              {resolution && (
                <p className="text-[15px] wrap-break-word">
                  <span className="font-semibold">Answer: </span>
                  {resolution}
                </p>
              )}
              {(complaint.status === 'open' || complaint.status === 'in_review') && (
                <div className="mt-2 flex flex-wrap gap-3">
                  {complaint.status === 'open' && (
                    <ActionForm
                      variant="secondary"
                      label="Start looking into it"
                      title="Take on this complaint?"
                      body="The person sees that SeatGo is looking into it."
                      confirmLabel="Take it on"
                      doneMessage="Marked as being looked at"
                      onSubmit={() => change({ id }, { status: 'in_review' })}
                    />
                  )}
                  <ActionForm label="Resolve" confirmLabel="Resolve" {...close('resolved')} />
                  <ActionForm variant="danger" label="Dismiss" confirmLabel="Dismiss" {...close('dismissed')} />
                </div>
              )}
            </article>
          )
        }}
      </AdminList>
    </>
  )
}
