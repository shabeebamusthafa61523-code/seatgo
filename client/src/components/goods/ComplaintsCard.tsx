import { useState, type FormEvent } from 'react'
import { ComplaintBadge } from '@/components/admin/badges'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { FieldMessage } from '@/components/ui/FieldMessage'
import { SelectField } from '@/components/ui/SelectField'
import { Sheet } from '@/components/ui/Sheet'
import { SkeletonList } from '@/components/ui/Skeleton'
import { ErrorState } from '@/components/ui/StateMessage'
import { TextAreaField } from '@/components/ui/TextAreaField'
import { useCreateGoodsComplaint, useGoodsComplaints } from '@/hooks/useGoodsBookings'
import { getFieldErrors, getFormError } from '@/lib/formErrors'
import { COMPLAINT_LABELS, formatDateTime } from '@/lib/goods'
import { useUiStore } from '@/stores/ui.store'
import type { ComplaintCategory } from '@/types/goods'

/** The customer's own complaints about a booking, with SeatGo's answers. */
export function ComplaintsCard({ bookingId }: { bookingId: string }) {
  const { data, error, refetch } = useGoodsComplaints(bookingId)
  const showToast = useUiStore((state) => state.showToast)
  const create = useCreateGoodsComplaint()
  const [isOpen, setIsOpen] = useState(false)
  // One at a time: the API refuses a second until the first is closed.
  const isWaiting = data?.some(({ status }) => status === 'open' || status === 'in_review')

  function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    create.mutate(
      {
        id: bookingId,
        category: String(form.get('category')) as ComplaintCategory,
        description: String(form.get('description')).trim(),
      },
      {
        onSuccess: () => {
          setIsOpen(false)
          showToast('Complaint sent')
        },
      },
    )
  }

  return (
    <Card title="Problems">
      {error ? (
        <ErrorState error={error} onRetry={refetch} />
      ) : !data ? (
        <SkeletonList count={1} itemClassName="h-20" />
      ) : (
        <>
          {data.length > 0 && (
            <ul className="mb-4 divide-y divide-line">
              {data.map(({ id, category, description, status, resolution, createdAt }) => (
                <li key={id} className="py-3 first:pt-0">
                  <div className="flex items-start justify-between gap-3">
                    <h3 className="font-bold">{COMPLAINT_LABELS[category]}</h3>
                    <ComplaintBadge status={status} />
                  </div>
                  <p className="text-sm text-muted">{formatDateTime(createdAt)}</p>
                  <p className="mt-1 text-[15px] whitespace-pre-line wrap-break-word">{description}</p>
                  {resolution && (
                    <p className="mt-2 rounded-xl bg-mint p-3 text-[15px] whitespace-pre-line wrap-break-word">
                      <span className="font-semibold">SeatGo: </span>
                      {resolution}
                    </p>
                  )}
                </li>
              ))}
            </ul>
          )}
          {isWaiting ? (
            <p className="text-sm text-muted">SeatGo’s answer will appear here.</p>
          ) : (
            <Button
              variant="secondary"
              className="w-full"
              onClick={() => {
                create.reset()
                setIsOpen(true)
              }}
            >
              Report a problem
            </Button>
          )}
        </>
      )}
      <Sheet open={isOpen} onClose={() => setIsOpen(false)} title="Report a problem">
        <form onSubmit={send} className="space-y-4">
          <SelectField
            label="What is it about?"
            name="category"
            required
            options={[
              { value: '', label: 'Choose one' },
              ...Object.entries(COMPLAINT_LABELS).map(([value, label]) => ({ value, label })),
            ]}
          />
          <TextAreaField
            label="What happened?"
            name="description"
            rows={5}
            required
            minLength={10}
            maxLength={2000}
            error={getFieldErrors(create.error).description}
          />
          <FieldMessage error={getFormError(create.error)} />
          <Button type="submit" loading={create.isPending} className="w-full">
            Send to SeatGo
          </Button>
        </form>
      </Sheet>
    </Card>
  )
}
