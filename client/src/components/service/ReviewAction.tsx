import { ActionForm } from '@/components/service/ActionForm'
import { reviewSchema } from '@/lib/serviceSchemas'
import type { ReviewInput } from '@/types/service'

interface ReviewActionProps {
  /** Who or what is rated. */
  subject: string
  onSend: (input: ReviewInput) => Promise<unknown>
}

export function ReviewAction({ subject, onSend }: ReviewActionProps) {
  return (
    <ActionForm
      className="w-full"
      label={`Rate ${subject}`}
      title={`Rate ${subject}`}
      confirmLabel="Send rating"
      doneMessage="Thank you for your rating"
      fields={[
        { name: 'rating', label: 'Your rating', type: 'rating' },
        { name: 'comment', label: 'Comment (optional)', type: 'textarea', maxLength: 1000 },
      ]}
      schema={reviewSchema}
      onSubmit={onSend}
    />
  )
}
