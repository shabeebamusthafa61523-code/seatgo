import { Construction } from 'lucide-react'
import { Outlet, ScrollRestoration, useLocation } from 'react-router-dom'
import { BottomNav } from '@/components/BottomNav'
import { Header } from '@/components/Header'
import type { Role } from '@/components/navItems'
import { PassengerHeader } from '@/components/PassengerHeader'
import { ButtonLink } from '@/components/ui/Button'
import { StateMessage } from '@/components/ui/StateMessage'
import { Toast } from '@/components/ui/Toast'
import { usePlatformStatus } from '@/hooks/usePlatformStatus'
import { PageContainer } from '@/layouts/PageContainer'

function getPausedService(
  pathname: string,
  services?: { rides: boolean; goods: boolean; rental: boolean; assistance: boolean },
): string | null {
  if (!services) return null
  if (!services.goods && (pathname.startsWith('/goods') || pathname.startsWith('/driver/goods'))) {
    return 'Goods transport'
  }
  if (
    !services.rides &&
    (pathname === '/passenger-rides' ||
      pathname.startsWith('/search') ||
      pathname.startsWith('/rides') ||
      pathname.startsWith('/book') ||
      pathname.startsWith('/driver/post') ||
      pathname.startsWith('/driver/rides') ||
      pathname.startsWith('/driver/bookings'))
  ) {
    return 'Rides'
  }
  return null
}

interface AppShellProps {
  role: Role
  /** For pages with their own fixed bar at the bottom of the screen. */
  hideBottomNav?: boolean
}

/** Page frame shared by both roles. The role decides which navigation is shown. */
export function AppShell({ role, hideBottomNav = false }: AppShellProps) {
  const { pathname } = useLocation()
  const { data: platform } = usePlatformStatus()
  const maintenance = platform?.maintenance
  const pausedService = role !== 'admin' ? getPausedService(pathname, platform?.services) : null

  return (
    <div className="min-h-dvh w-full overflow-x-clip bg-canvas pb-[calc(5.5rem+env(safe-area-inset-bottom))] text-ink md:pb-12">
      {role === 'passenger' ? <PassengerHeader /> : <Header role={role} />}
      {role !== 'admin' && maintenance?.enabled && (
        <div
          role="status"
          className="bg-amber-100 px-4 py-2.5 text-center text-sm font-semibold text-amber-950"
        >
          {maintenance.message || 'SeatGo is currently under maintenance. Please try again later.'}
        </div>
      )}
      <main key={pathname} className="animate-page">
        {pausedService ? (
          <PageContainer>
            <StateMessage
              icon={Construction}
              title={`${pausedService} is temporarily unavailable`}
              body="An administrator has paused this service. Please check back later."
            >
              <ButtonLink to={role === 'driver' ? '/driver' : '/'}>Go back home</ButtonLink>
            </StateMessage>
          </PageContainer>
        ) : (
          <Outlet />
        )}
      </main>
      {!hideBottomNav && <BottomNav role={role} />}
      <Toast />
      <ScrollRestoration />
    </div>
  )
}
