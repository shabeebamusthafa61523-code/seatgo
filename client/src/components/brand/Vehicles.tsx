import type { ComponentType } from 'react'
import type { ServiceId } from '@/config/services'

/*
 * One vehicle for each service, for use inside an SVG. All face right in a box of 200 by 100, and
 * their wheels touch the ground at 100.
 */

const GLASS = '#1f4438'
const SEAM = { fill: 'none', stroke: '#17352b', strokeOpacity: 0.16, strokeWidth: 1.5 }

function Wheel({ x }: { x: number }) {
  return (
    <g transform={`translate(${x} 87)`}>
      <path d="M-16 0A16 16 0 0 1 16 0Z" fill="#17201c" />
      <circle r="13" fill="#2a3631" />
      <circle r="7" fill="#c3ccc7" />
      <circle r="2" fill="#2a3631" />
    </g>
  )
}

function Sedan({ body, trim }: { body: string; trim: string }) {
  return (
    <>
      <path
        d="M6 74C6 64 13 59 31 56L57 35C63 30 70 28 79 28H113C123 28 130 31 137 36L158 54C180 57 194 62 194 74V82C194 85 192 87 189 87H11C8 87 6 85 6 82Z"
        fill={body}
      />
      <path d="M50 55L67 41C70 38 73 37 78 37H94V55ZM99 37H112C119 37 124 38 129 42L145 55H99Z" fill={GLASS} />
      <path d="M96.500 57V84" {...SEAM} />
      <path d="M6 70H194V73H6Z" fill={trim} />
      <path d="M182 62H188C191 63 192 65 193 67H182Z" fill="#ffd9a3" />
      <Wheel x={45} />
      <Wheel x={154} />
    </>
  )
}

function Taxi() {
  return (
    <>
      <rect x="84" y="20" width="24" height="9" rx="2" fill="#f4a340" />
      <Sedan body="#fff" trim="#f4a340" />
    </>
  )
}

/** The front of both trucks. */
function Cab({ body, trim }: { body: string; trim: string }) {
  return (
    <>
      <path d="M126 80V30C126 25 129 22 134 22H157C163 22 167 24 170 29L182 51C190 53 195 57 195 64V80Z" fill={body} />
      <path d="M136 31H155C159 31 161 32 163 35L171 51H136Z" fill={GLASS} />
      <path d="M126 66H195V69H126Z" fill={trim} />
      <path d="M186 57H191C193 58 194 60 194 62H186Z" fill="#ffd9a3" />
    </>
  )
}

const CHASSIS = 'M5 77H195V84C195 86 194 87 192 87H8C6 87 5 86 5 84Z'

/** A mini truck with boxes. */
function MiniTruck() {
  return (
    <>
      <path d="M16 24H50V52H16ZM84 20H112V52H84Z" fill="#e6cda8" />
      <path d="M54 33H80V52H54Z" fill="#d3b48a" />
      <path d="M33 24V52M67 33V52M98 20V52" {...SEAM} />
      <path d="M5 50H121V78H5Z" fill="#cf7d2c" />
      <path d="M5 50H121V54H5Z" fill="#b5681f" />
      <Cab body="#fff8ec" trim="#cf7d2c" />
      <path d={CHASSIS} fill="#33403a" />
      <Wheel x={38} />
      <Wheel x={158} />
    </>
  )
}

/** A recovery truck carrying a car. */
function TowTruck() {
  return (
    <>
      <g transform="translate(8 12) scale(0.56)">
        <Sedan body="#dde3ea" trim="#b9c4d1" />
      </g>
      <path d="M5 68H122V77H5Z" fill="#f4a340" />
      <rect x="139" y="15" width="14" height="7" rx="2" fill="#f4a340" />
      <Cab body="#3d74c0" trim="#fff" />
      <path d={CHASSIS} fill="#33403a" />
      <Wheel x={38} />
      <Wheel x={158} />
    </>
  )
}

/** A tempo traveller. */
function Traveller() {
  return (
    <>
      <path
        d="M5 80V32C5 23 11 18 20 18H140C151 18 158 22 163 30L175 51C189 54 195 59 195 69V83C195 86 194 87 192 87H8C6 87 5 86 5 83Z"
        fill="#8661b4"
      />
      <path d="M15 28H39V50H15ZM43 28H67V50H43ZM71 28H95V50H71ZM99 28H119V50H99ZM126 28H141C147 28 151 30 154 34L163 50H126Z" fill={GLASS} />
      <path d="M122.500 26V84" {...SEAM} />
      <path d="M5 65H195V68H5Z" fill="#fff" />
      <path d="M185 56H190C192 57 194 59 194 61H185Z" fill="#ffd9a3" />
      <Wheel x={42} />
      <Wheel x={156} />
    </>
  )
}

const VEHICLES: Record<ServiceId, ComponentType> = {
  rides: Taxi,
  goods: MiniTruck,
  assistance: TowTruck,
  rental: Traveller,
}

export function Vehicle({ service }: { service: ServiceId }) {
  const Art = VEHICLES[service]
  return <Art />
}
