import { Rating } from '@/components/rides/DriverSummary'
import { formatFullDate } from '@/lib/date'
import type { PublicReview } from '@/types/service'

export function ReviewList({ reviews }: { reviews: PublicReview[] }) {
  if (reviews.length === 0) return <p className="text-sm text-muted">No ratings yet.</p>
  return (
    <ul className="divide-y divide-line">
      {reviews.map(({ id, author, rating, comment, createdAt }) => (
        <li key={id} className="py-3 first:pt-0 last:pb-0">
          <p className="flex flex-wrap items-center gap-x-2">
            <span className="font-semibold">{author}</span>
            <Rating value={rating} />
          </p>
          {comment && <p className="text-[15px] wrap-break-word">{comment}</p>}
          <p className="text-sm text-muted">{formatFullDate(createdAt)}</p>
        </li>
      ))}
    </ul>
  )
}
