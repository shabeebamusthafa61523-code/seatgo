import { ActionForm } from '@/components/service/ActionForm'
import { CaseBadge } from '@/components/service/badges'
import { formatDateTime } from '@/lib/goods'
import { complaintSchema } from '@/lib/serviceSchemas'
import type { ComplaintInput, ServiceComplaint } from '@/types/service'

interface ServiceCasesProps {
  complaints: ServiceComplaint[]
  categories: Record<string, string>
  onSend: (input: ComplaintInput) => Promise<unknown>
}

/** A person's own complaints about one booking, with SeatGo's answers. One is open at a time. */
export function ServiceCases({ complaints, categories, onSend }: ServiceCasesProps) {
  const isWaiting = complaints.some(({ status }) => status === 'open' || status === 'in_review')
  return (
    <>
      {complaints.length > 0 && (
        <ul className="mb-4 divide-y divide-line">
          {complaints.map(({ id, category, description, status, resolution, createdAt }) => (
            <li key={id} className="py-3 first:pt-0">
              <div className="flex items-start justify-between gap-3">
                <h3 className="font-bold">{categories[category] ?? category}</h3>
                <CaseBadge status={status} />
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
        <ActionForm
          variant="secondary"
          className="w-full"
          label="Report a problem"
          title="Report a problem"
          confirmLabel="Send to SeatGo"
          doneMessage="Complaint sent"
          fields={[
            {
              name: 'category',
              label: 'What is it about?',
              type: 'select',
              options: Object.entries(categories).map(([value, label]) => ({ value, label })),
            },
            { name: 'description', label: 'What happened?', type: 'textarea', maxLength: 2000 },
          ]}
          schema={complaintSchema}
          onSubmit={onSend}
        />
      )}
    </>
  )
}
