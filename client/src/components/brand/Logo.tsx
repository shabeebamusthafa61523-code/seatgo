/** The mark is a passenger in a seat: an orange head above a reclined seat. */
export function Logo({ onDark = false }: { onDark?: boolean }) {
  return (
    <span className="inline-flex items-center gap-2.5">
      <svg viewBox="0 0 40 40" className="size-10" aria-hidden>
        <rect width="40" height="40" rx="12" fill={onDark ? '#fff' : '#087f5b'} />
        <circle cx="12.5" cy="10" r="4" fill="#f4a340" />
        <path
          d="M13 19l3 10.500H28"
          fill="none"
          stroke={onDark ? '#087f5b' : '#fff'}
          strokeWidth="5.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      <span
        className={`text-[22px] font-extrabold tracking-tight ${onDark ? 'text-white' : 'text-ink'}`}
      >
        Seat<span className={onDark ? 'text-accent' : 'text-primary'}>Go</span>
      </span>
    </span>
  )
}
