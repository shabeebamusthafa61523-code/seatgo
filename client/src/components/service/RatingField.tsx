import { Star } from 'lucide-react'
import { FieldMessage } from '@/components/ui/FieldMessage'

interface RatingFieldProps {
  label: string
  value: number
  error?: string
  onChange: (value: number) => void
}

export function RatingField({ label, value, error, onChange }: RatingFieldProps) {
  return (
    <div role="group" aria-label={label}>
      <p className="text-sm font-semibold">{label}</p>
      <div className="-ml-2 flex">
        {[1, 2, 3, 4, 5].map((stars) => (
          <button
            key={stars}
            type="button"
            aria-label={`${stars} of 5`}
            aria-pressed={value === stars}
            onClick={() => onChange(stars)}
            className="grid size-12 place-items-center rounded-xl"
          >
            <Star
              className={`size-7 ${stars <= value ? 'fill-accent text-accent' : 'text-[#b9c5bf]'}`}
              aria-hidden
            />
          </button>
        ))}
      </div>
      <FieldMessage error={error} />
    </div>
  )
}
