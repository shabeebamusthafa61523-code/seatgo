import type { ComponentType } from 'react'
import type { ServiceId } from '@/config/services'

/*
 * One vehicle for each service, for use inside an SVG. All face right in a box of 200 by 100, and
 * their wheels touch the ground at 100.
 */

const GLASS = '#17352b'

function Wheel({ x }: { x: number }) {
  return (
    <g transform={`translate(${x} 86)`}>
      <circle r="14" fill="#141b18" />
      <circle r="6.5" fill="#cfd8d3" />
      <circle r="2" fill="#141b18" />
    </g>
  )
}

function Sedan({ body, trim }: { body: string; trim: string }) {
  return (
    <>
      <path
        d="M5 76C5 62 12 56 30 53L56 29C61 24 67 22 75 22H118C127 22 133 25 138 31L155 52C180 55 194 61 194 76V83C194 85 193 86 191 86H8C6 86 5 85 5 83Z"
        fill={body}
      />
      <path d="M47 53L67 34C69 32 71 31 74 31H94V53ZM101 31H117C122 31 126 33 129 37L142 53H101Z" fill={GLASS} />
      <path d="M5 68H194V74H5Z" fill={trim} />
      <path d="M182 60H190C192 62 193 64 193 67H182Z" fill="#ffd9a3" />
      <path d="M106 60H116" stroke={GLASS} strokeWidth="2.5" strokeLinecap="round" opacity="0.5" />
      <Wheel x={45} />
      <Wheel x={153} />
    </>
  )
}

function Taxi() {
  return (
    <>
      <rect x="80" y="12" width="32" height="11" rx="3" fill="#f4a340" />
      <Sedan body="#fff" trim="#f4a340" />
    </>
  )
}

/** A mini truck with household goods. */
function MiniTruck() {
  return (
    <>
      <rect x="12" y="4" width="30" height="42" rx="2" fill="#a9642a" />
      <path d="M27 4V46M23 24V29M31 24V29" stroke="#7c4617" strokeWidth="2" />
      <rect x="46" y="22" width="30" height="24" rx="2" fill="#e8c797" />
      <path d="M58 22H64V34H58Z" fill="#c99b5c" />
      <rect x="50" y="4" width="22" height="18" rx="2" fill="#f0d8b2" />
      <path d="M58 4H64V13H58Z" fill="#c99b5c" />
      <path d="M80 46V28C80 24 83 22 86 22H110C114 22 116 24 116 28V46Z" fill="#6f8f82" />
      <path d="M85 46V36H111V46Z" fill="#8fae9f" />
      <path d="M5 44H121V78H5Z" fill="#d9822b" />
      <path d="M5 44H121V50H5Z" fill="#b5651a" />
      <path d="M34 50V78M63 50V78M92 50V78" stroke="#b5651a" strokeWidth="3" />
      <path d="M125 80V27C125 22 128 19 133 19H158C164 19 168 21 171 27L183 50C191 52 195 56 195 63V80Z" fill="#fff4e3" />
      <path d="M136 28H156C160 28 162 29 164 32L173 50H136Z" fill={GLASS} />
      <path d="M125 64H195V70H125Z" fill="#d9822b" />
      <path d="M186 56H193C194 58 195 60 195 62H186Z" fill="#ffd9a3" />
      <path d="M5 78H195V84C195 85 194 86 193 86H7C6 86 5 85 5 84Z" fill="#33403a" />
      <Wheel x={38} />
      <Wheel x={157} />
    </>
  )
}

/** A recovery truck carrying a car. */
function TowTruck() {
  return (
    <>
      <g transform="translate(6 9) scale(0.58)">
        <Sedan body="#cdd6e2" trim="#aab7c8" />
      </g>
      <path d="M2 66H122V77H2Z" fill="#f4a340" />
      <path d="M14 77L22 66H32L24 77ZM42 77L50 66H60L52 77ZM70 77L78 66H88L80 77ZM98 77L106 66H116L108 77Z" fill="#26332d" />
      <rect x="138" y="9" width="17" height="10" rx="4" fill="#f4a340" />
      <path d="M125 80V27C125 22 128 19 133 19H158C164 19 168 21 171 27L183 50C191 52 195 56 195 63V80Z" fill="#3f82e0" />
      <path d="M136 28H156C160 28 162 29 164 32L173 50H136Z" fill={GLASS} />
      <path d="M125 62H195V68H125Z" fill="#fff" />
      <path d="M186 54H192C194 56 195 58 195 60H186Z" fill="#ffd9a3" />
      <path d="M4 77H195V84C195 85 194 86 193 86H6C5 86 4 85 4 84Z" fill="#33403a" />
      <Wheel x={38} />
      <Wheel x={157} />
    </>
  )
}

/** A tempo traveller. */
function Traveller() {
  return (
    <>
      <path d="M34 9H128C131 9 132 11 132 14H30C30 11 31 9 34 9Z" fill="#5b3590" />
      <path
        d="M5 80V28C5 19 11 14 20 14H140C151 14 158 18 163 27L175 49C189 52 195 57 195 68V83C195 85 194 86 192 86H8C6 86 5 85 5 83Z"
        fill="#9a6cd0"
      />
      <path d="M15 24H37V48H15ZM42 24H64V48H42ZM69 24H91V48H69ZM96 24H118V48H96ZM126 24H141C147 24 151 26 154 31L163 48H126Z" fill={GLASS} />
      <path d="M5 61H195V67H5Z" fill="#fff" />
      <path d="M122 24V84" stroke="#7d50b3" strokeWidth="2" />
      <path d="M185 53H191C193 55 194 57 194 60H185Z" fill="#ffd9a3" />
      <Wheel x={42} />
      <Wheel x={155} />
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
