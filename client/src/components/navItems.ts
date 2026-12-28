import {
  Bell,
  CarFront,
  Compass,
  House,
  IndianRupee,
  LayoutDashboard,
  Ticket,
  UserRound,
  UsersRound,
  type LucideIcon,
} from 'lucide-react'
import type { ComponentType } from 'react'
import { PendingRequestsBadge } from '@/components/driver/PendingRequestsBadge'
import { UnreadBadge } from '@/components/UnreadBadge'

export type Role = 'passenger' | 'driver'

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
    { to: '/explore', label: 'Explore', icon: Compass },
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
}
