import { getPlace } from '@/data/places'
import type { Ride } from '@/types/ride'

/** Placeholder drawing of the route. Replace with a live map when a provider is chosen. */
export function RouteMap({ ride }: { ride: Ride }) {
  const from = getPlace(ride.from).name
  const to = getPlace(ride.to).name
  return (
    <figure className="relative overflow-hidden rounded-card bg-[#e4efe8] shadow-card">
      <svg
        viewBox="0 14 400 200"
        preserveAspectRatio="xMidYMid slice"
        role="img"
        aria-label={`Illustration of the route from ${from} to ${to}`}
        className="aspect-2/1 w-full"
      >
        <path d="M-10 60C60 90 70 150 30 230H-10Z" fill="#c5e0ea" />
        <path d="M250-10C270 40 330 50 410 40V-10Z" fill="#d2e6d8" />
        <path d="M150 230C190 180 260 190 300 230Z" fill="#d2e6d8" />
        <g fill="none" stroke="#fff" strokeWidth="7">
          <path d="M40-10C90 60 120 120 110 230" />
          <path d="M-10 190C120 170 260 200 410 150" />
          <path d="M200-10C210 70 280 120 290 230" />
          <path d="M60 40C180 60 300 40 410 90" />
        </g>
        <path
          d="M88 168C130 160 120 108 170 104S240 128 262 92S300 58 322 56"
          fill="none"
          stroke="#087f5b"
          strokeWidth="6"
          strokeLinecap="round"
        />
        <circle cx="88" cy="168" r="9" fill="#fff" stroke="#087f5b" strokeWidth="5" />
        <circle cx="322" cy="56" r="9" fill="#fff" stroke="#f4a340" strokeWidth="5" />
        <g fontSize="13" fontWeight="700" fill="#202824" stroke="#fff" strokeWidth="4" paintOrder="stroke">
          <text x="88" y="196" textAnchor="middle">
            {from}
          </text>
          <text x="322" y="36" textAnchor="middle">
            {to}
          </text>
        </g>
      </svg>
      <figcaption className="absolute right-3 bottom-3 rounded-lg bg-white px-2.5 py-1 text-xs font-semibold text-muted">
        Route sketch, not to scale
      </figcaption>
    </figure>
  )
}
