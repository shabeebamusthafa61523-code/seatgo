import { Star } from 'lucide-react'
import { Card } from '@/components/ui/Card'
import { SkeletonList } from '@/components/ui/Skeleton'
import { useDriverReviews } from '@/hooks/useDriver'
import { formatDay } from '@/lib/date'
import type { DriverProfile } from '@/types/driver'

const STARS = [1, 2, 3, 4, 5]

export function ReviewsCard({ profile }: { profile: DriverProfile }) {
  const { data, error } = useDriverReviews()

  return (
    <Card title="Ratings and reviews">
      <p className="flex items-center gap-3">
        <span className="text-4xl font-extrabold tracking-tight">
          {profile.ratingCount > 0 ? profile.rating.toFixed(1) : 'New'}
        </span>
        <span>
          <Stars value={Math.round(profile.rating)} />
          <span className="block text-sm text-muted">{profile.ratingCount} ratings</span>
        </span>
      </p>
      <div className="mt-4 border-t border-line pt-4">
        {error ? (
          <p role="alert" className="text-sm font-semibold text-danger">
            {error.message}
          </p>
        ) : !data ? (
          <SkeletonList count={2} itemClassName="h-16" />
        ) : data.length === 0 ? (
          <p className="text-sm text-muted">Reviews from passengers will appear here.</p>
        ) : (
          <ul className="space-y-4">
            {data.map(({ id, passengerName, rating, comment, date }) => (
              <li key={id}>
                <p className="flex flex-wrap items-center justify-between gap-x-3">
                  <span className="font-semibold">{passengerName}</span>
                  <span className="text-sm text-muted">{formatDay(date)}</span>
                </p>
                <Stars value={rating} />
                {comment && <p className="mt-1 text-[15px]">{comment}</p>}
              </li>
            ))}
          </ul>
        )}
      </div>
    </Card>
  )
}

function Stars({ value }: { value: number }) {
  return (
    <span role="img" aria-label={`${value} out of 5 stars`} className="flex gap-0.5">
      {STARS.map((star) => (
        <Star
          key={star}
          className={`size-4 ${star <= value ? 'fill-accent text-accent' : 'text-[#c3cdc8]'}`}
        />
      ))}
    </span>
  )
}
