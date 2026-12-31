import { Palm } from '@/components/brand/KeralaScene'
import { Vehicle } from '@/components/brand/Vehicles'

const ROAD = '#26332d'
const LINE = { fill: 'none', stroke: '#f4a340', strokeWidth: 3, strokeDasharray: '26 20' }

/** All four services on one road. Phones get two lanes, so that the vehicles stay large. */
export function MobilityScene() {
  return (
    <>
      <svg viewBox="0 0 400 268" className="block w-full overflow-visible sm:hidden" aria-hidden>
        <circle cx="300" cy="44" r="24" fill="#f4a340" />
        <path d="M-9 74C60 24 120 40 190 66S330 34 409 70V268H-9Z" fill="#0b8c65" />
        <path d="M-9 100C70 66 150 96 230 80S360 78 409 96V268H-9Z" fill="#067052" />
        <Palm x={200} y={128} scale={0.62} lean={10} />
        <Palm x={384} y={126} scale={0.56} lean={-12} />
        <path d="M-9 122H409V268H-9Z" fill="#066046" />
        <path d="M-9 132H409V158H-9ZM-9 236H409V268H-9Z" fill={ROAD} />
        <path d="M-9 148H409M-9 254H409" {...LINE} strokeWidth="2" strokeDasharray="16 12" />
        <g transform="translate(14 60) scale(0.84)">
          <Vehicle service="rides" />
        </g>
        <g transform="translate(214 60) scale(0.84)">
          <Vehicle service="goods" />
        </g>
        <g transform="translate(14 160) scale(0.84)">
          <Vehicle service="assistance" />
        </g>
        <g transform="translate(214 160) scale(0.84)">
          <Vehicle service="rental" />
        </g>
      </svg>
      <svg
        viewBox="0 0 1440 330"
        className="mx-auto hidden w-full max-w-[1440px] overflow-visible sm:block"
        aria-hidden
      >
        <circle cx="1010" cy="92" r="50" fill="#f4a340" />
        <path d="M-900 190H0C150 80 290 96 430 160S720 50 880 122S1220 70 1440 170H2340V330H-900Z" fill="#0b8c65" />
        <path d="M-900 226H0C190 150 370 214 560 190S900 158 1080 202S1310 166 1440 206H2340V330H-900Z" fill="#067052" />
        <Palm x={30} y={256} scale={1.2} lean={-14} />
        <Palm x={362} y={256} scale={1.35} lean={16} />
        <Palm x={722} y={256} scale={1.1} lean={-12} />
        <Palm x={1078} y={256} scale={1.4} lean={-18} />
        <Palm x={1420} y={256} scale={1.1} lean={12} />
        <path d="M-900 248H2340V330H-900Z" fill="#066046" />
        <path d="M-900 266H2340V330H-900Z" fill={ROAD} />
        <path d="M-900 308H2340" {...LINE} />
        {(['rides', 'goods', 'assistance', 'rental'] as const).map((service, index) => (
          <g key={service} transform={`translate(${72 + index * 352} 156) scale(1.28)`}>
            <Vehicle service={service} />
          </g>
        ))}
      </svg>
    </>
  )
}
