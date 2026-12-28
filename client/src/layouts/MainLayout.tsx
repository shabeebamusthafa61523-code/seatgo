import { useMatch } from 'react-router-dom'
import { AppShell } from '@/layouts/AppShell'

/** Passenger pages. */
export function MainLayout() {
  // Ride details has its own fixed booking bar in place of the bottom navigation.
  const hasBookingBar = useMatch('/rides/:rideId') !== null
  return <AppShell role="passenger" hideBottomNav={hasBookingBar} />
}
