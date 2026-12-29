import { useRef, useState } from 'react'
import { AdminUnlockSheet } from '@/components/auth/AdminUnlockSheet'

const TAP_TARGET = 5
const TAP_WINDOW_MS = 2500

/** The mark is a passenger in a seat: an orange head above a reclined seat. */
export function Logo({ onDark = false }: { onDark?: boolean }) {
  const [open, setOpen] = useState(false)
  const tapsRef = useRef<{ count: number; lastAt: number }>({ count: 0, lastAt: 0 })

  function handleTap() {
    const now = Date.now()
    const withinWindow = now - tapsRef.current.lastAt <= TAP_WINDOW_MS
    const nextCount = withinWindow ? tapsRef.current.count + 1 : 1
    if (nextCount >= TAP_TARGET) {
      tapsRef.current = { count: 0, lastAt: 0 }
      setOpen(true)
    } else {
      tapsRef.current = { count: nextCount, lastAt: now }
    }
  }

  return (
    <>
      <span
        onClick={handleTap}
        className="inline-flex cursor-pointer select-none items-center gap-2.5"
      >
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
      <AdminUnlockSheet open={open} onClose={() => setOpen(false)} />
    </>
  )
}
