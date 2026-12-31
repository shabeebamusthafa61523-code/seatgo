import {
  BadgeCheck,
  Bell,
  CarFront,
  CarTaxiFront,
  House,
  IndianRupee,
  LayoutDashboard,
  Ticket,
  Truck,
  UserRound,
  UsersRound,
  type LucideIcon,
} from 'lucide-react'
import type { ComponentType } from 'react'
import { PendingRequestsBadge } from '@/components/driver/PendingRequestsBadge'
import { UnreadBadge } from '@/components/UnreadBadge'
import { RIDES_PATH } from '@/data/services'

export type Role = 'passenger' | 'driver' | 'admin'

export interface NavItem {
  to: string
  label: string
  icon: LucideIcon
  Badge?: ComponentType<{ className?: string }>
}

/** Main navigation for each role. The first item is that role's home. */
export const NAVIGATION: Record<Role, NavItem[]> = {
  passenger: [
    { to: '/', label: 'Home', icon: House },
    { to: RIDES_PATH, label: 'Book a Ride', icon: CarTaxiFront },
    { to: '/my-rides', label: 'My Rides', icon: Ticket },
    { to: '/notifications', label: 'Notifications', icon: Bell, Badge: UnreadBadge },
    { to: '/profile', label: 'Profile', icon: UserRound },
  ],
  driver: [
    { to: '/driver', label: 'Dashboard', icon: LayoutDashboard },
    { to: '/driver/rides', label: 'My Rides', icon: CarFront },
    { to: '/driver/bookings', label: 'Bookings', icon: UsersRound, Badge: PendingRequestsBadge },
    { to: '/driver/earnings', label: 'Earnings', icon: IndianRupee },
    { to: '/driver/profile', label: 'Profile', icon: UserRound },
  ],
  admin: [
    { to: '/admin', label: 'Overview', icon: LayoutDashboard },
    { to: '/admin/drivers', label: 'Drivers', icon: BadgeCheck },
    { to: '/admin/users', label: 'Users', icon: UsersRound },
    { to: '/admin/rides', label: 'Rides', icon: CarFront },
    { to: '/admin/bookings', label: 'Bookings', icon: Ticket },
    { to: '/admin/goods', label: 'Goods', icon: Truck },
  ],
}
