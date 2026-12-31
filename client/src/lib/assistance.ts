import {
  BadgeCheck,
  BatteryCharging,
  CarFront,
  CircleDot,
  CircleX,
  Clock3,
  Headset,
  MapPin,
  SearchX,
  Truck,
  Wrench,
  type LucideIcon,
} from 'lucide-react'
import type { PanelContent } from '@/components/service/StatusPanel'
import type { Tone } from '@/components/ui/Badge'
import type { GeoPoint } from '@/types/service'
import type { AssistanceRequest, AssistanceStatus, VehicleKind } from '@/types/assistance'

/** About 100 m is enough to look for providers, and keeps the exact place out of the address. */
export const toNear = (pin?: GeoPoint) =>
  pin ? { lat: Number(pin.lat.toFixed(3)), lng: Number(pin.lng.toFixed(3)) } : {}

/**
 * Services that must not be offered yet, whatever the API sends. Fuel delivery waits for a legal
 * and an operational decision.
 */
const HELD_SERVICES = ['fuel_delivery', 'fuel-delivery', 'fuel']
export const isHeld = ({ key }: { key: string }) => HELD_SERVICES.includes(key)

export const VEHICLE_KINDS: Record<VehicleKind, string> = {
  two_wheeler: 'Two-wheeler',
  auto: 'Auto',
  car: 'Car',
  suv: 'SUV',
  van: 'Van or traveller',
  bus: 'Bus',
  truck: 'Truck',
}
export const VEHICLE_KIND_OPTIONS = Object.entries(VEHICLE_KINDS).map(([value, label]) => ({
  value,
  label,
}))

const ICONS: [RegExp, LucideIcon][] = [
  [/tow/, Truck],
  [/punct|tyre/, CircleDot],
  [/batter|jump/, BatteryCharging],
  [/repair|mechanic/, Wrench],
]
export const getServiceIcon = (key: string): LucideIcon =>
  ICONS.find(([pattern]) => pattern.test(key))?.[1] ?? CarFront

export const ASSISTANCE_LABELS: Record<AssistanceStatus, string> = {
  searching: 'Finding help',
  needs_operator: 'SeatGo is stepping in',
  assigned: 'Provider assigned',
  en_route: 'On the way',
  arrived: 'Arrived',
  in_progress: 'Work under way',
  loaded: 'Vehicle loaded',
  delivered: 'Vehicle delivered',
  completed: 'Work done',
  closed: 'Closed',
  no_provider: 'Nobody available',
  cancelled: 'Cancelled',
}
export const ASSISTANCE_TONES: Record<AssistanceStatus, Tone> = {
  searching: 'amber',
  needs_operator: 'red',
  assigned: 'green',
  en_route: 'green',
  arrived: 'green',
  in_progress: 'green',
  loaded: 'green',
  delivered: 'green',
  completed: 'amber',
  closed: 'grey',
  no_provider: 'red',
  cancelled: 'red',
}

const FINISHED: AssistanceStatus[] = ['closed', 'no_provider', 'cancelled']
export const isAssistanceOver = (status: AssistanceStatus) => FINISHED.includes(status)

export const COMPLAINT_TOPICS = {
  safety: 'Safety',
  behaviour: 'Behaviour',
  price: 'Price',
  quality: 'The work',
  damage: 'Damage to the vehicle',
  delay: 'Delay',
  other: 'Something else',
}

export function getAssistancePanel({
  status,
  helper,
  service,
  cancelledBy,
  dispatch,
}: AssistanceRequest): PanelContent {
  const name = helper?.name ?? 'Your provider'
  switch (status) {
    case 'searching':
      return {
        icon: Clock3,
        tone: 'waiting',
        title: 'Finding a provider',
        body: dispatch?.offersSent
          ? `${dispatch.offersSent} asked so far, round ${dispatch.wave}. This page updates by itself.`
          : 'We are looking for someone nearby. This page updates by itself.',
      }
    case 'needs_operator':
      return {
        icon: Headset,
        tone: 'waiting',
        title: 'SeatGo is stepping in',
        body: 'Nobody has accepted yet, so our staff are looking for help for you.',
      }
    case 'assigned':
      return { icon: BadgeCheck, tone: 'active', title: 'Help is assigned', body: `${name} has taken your request.` }
    case 'en_route':
      return { icon: Truck, tone: 'active', title: 'Help is on the way', body: `${name} is driving to you.` }
    case 'arrived':
      return {
        icon: MapPin,
        tone: 'active',
        title: `${name} has arrived`,
        body: 'Check the name and number plate, then give the start code below.',
      }
    case 'in_progress':
      return { icon: Wrench, tone: 'active', title: 'Work is under way', body: `${name} is working on your vehicle.` }
    case 'loaded':
      return { icon: Truck, tone: 'active', title: 'Your vehicle is loaded', body: `${name} is taking it to the destination.` }
    case 'delivered':
      return { icon: MapPin, tone: 'active', title: 'Your vehicle has arrived', body: `${name} will finish the job now.` }
    case 'completed':
      return { icon: BadgeCheck, tone: 'waiting', title: 'Is everything done?', body: 'Check the work, then confirm below.' }
    case 'closed':
      return { icon: BadgeCheck, tone: 'done', title: 'All done', body: `${service.name} by ${name}.` }
    case 'no_provider':
      return {
        icon: SearchX,
        tone: 'bad',
        title: 'Nobody is available',
        body: 'We could not find a provider. You pay nothing. Call someone you trust, or ask again.',
      }
    case 'cancelled':
      return {
        icon: CircleX,
        tone: 'bad',
        title: 'Request cancelled',
        body: cancelledBy === 'customer' ? 'You cancelled this request.' : 'SeatGo cancelled this request.',
      }
  }
}
