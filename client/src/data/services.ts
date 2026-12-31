import { isAvailable, type ServiceId } from '@/config/services'

export interface Service {
  id: ServiceId
  /** Of its card on the homepage. */
  anchor: string
  name: string
  description: string
  features: string[]
  cta: string
  /** Its first page, used by the menus. */
  path: string
  /** Where the button on its card goes. */
  ctaPath: string
  /** Said while it is not available yet. */
  soonNote?: string
}

export const RIDES_PATH = '/passenger-rides'

export const SERVICES: Service[] = [
  {
    id: 'rides',
    anchor: 'passenger-rides',
    name: 'Passenger Rides',
    description:
      'Travel smarter with shared rides, individual seat bookings and convenient intercity journeys.',
    features: ['Shared rides', 'Individual seat booking', 'Intercity travel', 'Driver matching'],
    cta: 'Book a Ride',
    path: RIDES_PATH,
    ctaPath: RIDES_PATH,
  },
  {
    id: 'goods',
    anchor: 'goods-transport',
    name: 'Goods Transport',
    description: 'Move anything from household furniture to business cargo with the right vehicle.',
    features: [
      'Mini trucks and Tata Ace',
      'Pickup trucks',
      'Larger goods vehicles',
      'Household shifting',
      'Business goods and cargo',
      'Local and intercity transport',
    ],
    cta: 'Transport Goods',
    path: '/goods',
    ctaPath: '/goods/new',
  },
  {
    id: 'assistance',
    anchor: 'vehicle-assistance',
    name: 'Vehicle Assistance',
    description: 'Get help when your vehicle needs attention, wherever the road takes you.',
    features: [
      'Breakdown assistance',
      'Towing',
      'Puncture assistance',
      'Battery jump-start',
      'On-road mechanical support',
    ],
    cta: 'Get Assistance',
    path: '/assistance',
    ctaPath: '/assistance',
    soonNote: 'You cannot request help here yet. In an emergency, call 112.',
  },
  {
    id: 'rental',
    anchor: 'vehicle-rental',
    name: 'Vehicle Rental',
    description: 'Find the right vehicle for your next journey, trip or group travel.',
    features: ['Cars', 'SUVs', 'Vans', 'Tempo travellers', 'Hourly rental', 'Daily rental'],
    cta: 'Explore Rentals',
    path: '/rental',
    ctaPath: '/rental',
    soonNote: 'We plan to start with chauffeur-driven vehicles.',
  },
]

/** A service that is not available leads to its card, never to a page that cannot do anything. */
export const getServicePath = ({ id, path, anchor }: Service) =>
  isAvailable(id) ? path : `/#${anchor}`
