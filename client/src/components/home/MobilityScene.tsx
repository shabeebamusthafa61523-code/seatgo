import { Palm } from '@/components/brand/KeralaScene'
import { Vehicle } from '@/components/brand/Vehicles'

const ROAD = '#26332d'
const FAR_HILLS = '#0a5f47'
const NEAR_HILLS = '#07543f'
const LINE = { fill: 'none', stroke: '#fff', strokeOpacity: 0.3, strokeWidth: 2, strokeDasharray: '24 24' }
const ALL_SERVICES = ['rides', 'goods', 'assistance', 'rental'] as const

/** All four services moving forward on a single road across all screen sizes. */
export function MobilityScene() {
  return (
    <>
      <svg viewBox="0 0 400 144" className="block w-full overflow-hidden sm:hidden" aria-hidden>
        <circle cx="200" cy="34" r="18" fill="#f4a340" />
        <path d="M-9 72C60 32 130 46 200 66S330 40 409 68V144H-9Z" fill={FAR_HILLS} />
        <path d="M-9 96C70 70 150 94 230 82S360 80 409 94V144H-9Z" fill={NEAR_HILLS} />
        <path d="M-9 114H409V144H-9Z" fill={ROAD} />
        <path d="M-9 133H409" {...LINE} className="hero-road-line" />
        <g className="hero-convoy-sm">
          {[0, 880].map((offset) => (
            <g key={offset} transform={`translate(${offset} 0)`}>
              {ALL_SERVICES.map((service, index) => (
                <g key={service} transform={`translate(${20 + index * 220} 44) scale(0.8)`}>
                  <g className="hero-vehicle-bob" style={{ animationDelay: `${index * 0.2}s` }}>
                    <Vehicle service={service} />
                  </g>
                </g>
              ))}
            </g>
          ))}
        </g>
      </svg>
      <svg
        viewBox="0 0 1440 252"
        className="mx-auto hidden w-full max-w-[1440px] overflow-hidden sm:block"
        aria-hidden
      >
        <circle cx="720" cy="66" r="34" fill="#f4a340" />
        <path d="M-900 130H0C150 50 290 62 430 108S720 60 880 86S1220 40 1440 116H2340V252H-900Z" fill={FAR_HILLS} />
        <path d="M-900 164H0C190 112 370 156 560 138S900 118 1080 148S1310 124 1440 150H2340V252H-900Z" fill={NEAR_HILLS} />
        <Palm x={384} y={206} scale={1.15} lean={14} />
        <Palm x={1056} y={206} scale={1.25} lean={-16} />
        <path d="M-900 204H2340V252H-900Z" fill={ROAD} />
        <path d="M-900 236H2340" {...LINE} className="hero-road-line" />
        <g className="hero-convoy">
          {[0, 1440].map((offset) => (
            <g key={offset} transform={`translate(${offset} 0)`}>
              {ALL_SERVICES.map((service, index) => (
                <g key={service} transform={`translate(${60 + index * 360} 106) scale(1.1)`}>
                  <g className="hero-vehicle-bob" style={{ animationDelay: `${index * 0.22}s` }}>
                    <Vehicle service={service} />
                  </g>
                </g>
              ))}
            </g>
          ))}
        </g>
      </svg>
    </>
  )
}
