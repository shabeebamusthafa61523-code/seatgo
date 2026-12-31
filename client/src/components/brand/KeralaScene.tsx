interface PalmProps {
  x: number
  y: number
  scale: number
  lean?: number
}

const FRONDS = [
  'M0 0C-14-16-34-16-46-2C-32-7-16-5 0 0Z',
  'M0 0C-8-22-26-32-40-28C-24-22-10-14 0 0Z',
  'M0 0C-20-6-36 6-40 22C-28 10-14 4 0 0Z',
  'M0 0C14-16 34-16 46-2C32-7 16-5 0 0Z',
  'M0 0C8-22 26-32 40-28C24-22 10-14 0 0Z',
  'M0 0C20-6 36 6 40 22C28 10 14 4 0 0Z',
]

export function Palm({ x, y, scale, lean = 0 }: PalmProps) {
  return (
    <g transform={`translate(${x} ${y}) scale(${scale})`}>
      <path d={`M-3 0Q${lean / 4}-50 ${lean - 2}-96h4Q${lean / 4 + 6}-50 4 0Z`} fill="#033d2d" />
      <g transform={`translate(${lean} -96)`} fill="#033d2d">
        {FRONDS.map((frond) => (
          <path key={frond} d={frond} />
        ))}
      </g>
    </g>
  )
}

/** Decorative hero art: a shared taxi on a hill road lined with coconut palms. */
export function KeralaScene({ className = '' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 1200 240"
      preserveAspectRatio="xMidYMax slice"
      // The art stops growing at 1280px. Hills and road overflow it to reach the screen edges.
      className={`mx-auto max-w-7xl overflow-visible ${className}`}
      aria-hidden
    >
      <circle cx="636" cy="84" r="34" fill="#f4a340" />
      <path d="M-900 150H0C120 80 230 90 340 130S560 60 700 108S960 70 1200 132H2100V240H-900Z" fill="#0b8c65" />
      <path d="M-900 178H0C160 120 300 168 450 150S740 122 880 156S1080 130 1200 160H2100V240H-900Z" fill="#067052" />
      <Palm x={392} y={200} scale={0.95} lean={14} />
      <Palm x={446} y={204} scale={0.7} lean={-10} />
      <Palm x={812} y={200} scale={1} lean={-16} />
      <Palm x={110} y={196} scale={0.75} lean={-12} />
      <Palm x={1040} y={198} scale={0.85} lean={12} />
      <path d="M-900 194H0C300 180 800 206 1200 190H2100V240H-900Z" fill="#044a36" />
      <path d="M-900 208H0C300 196 800 220 1200 204H2100V226H1200C800 240 300 218 0 230H-900Z" fill="#26332d" />
      <path
        d="M-900 219H0C300 207 800 230 1200 215H2100"
        fill="none"
        stroke="#f4a340"
        strokeWidth="2.5"
        strokeDasharray="20 16"
      />
      <g transform="translate(560 166)">
        <path
          d="M4 34C4 25 10 22 20 21L34 7C37 4 40 3 45 3H72C77 3 80 5 83 9L92 21C104 23 109 26 109 35V41H4Z"
          fill="#fff"
        />
        <path d="M31 20L41 9.500C42 8.500 43 8 45 8H54V20ZM59 8H71C74 8 76 9 78 12L84 20H59Z" fill="#0b4f3b" />
        <path d="M4 31H109V35H4Z" fill="#f4a340" />
        <rect x="48" y="-4" width="18" height="6" rx="2" fill="#f4a340" />
        <circle cx="28" cy="42" r="9" fill="#141b18" />
        <circle cx="28" cy="42" r="4" fill="#cfd8d3" />
        <circle cx="86" cy="42" r="9" fill="#141b18" />
        <circle cx="86" cy="42" r="4" fill="#cfd8d3" />
      </g>
    </svg>
  )
}
