import { Outlet, ScrollRestoration, useLocation } from 'react-router-dom'
import { BottomNav } from '@/components/BottomNav'
import { Header } from '@/components/Header'
import type { Role } from '@/components/navItems'
import { Toast } from '@/components/ui/Toast'

interface AppShellProps {
  role: Role
  /** For pages with their own fixed bar at the bottom of the screen. */
  hideBottomNav?: boolean
}

/** Page frame shared by both roles. The role decides which navigation is shown. */
export function AppShell({ role, hideBottomNav = false }: AppShellProps) {
  const { pathname } = useLocation()

  return (
    <div className="min-h-dvh bg-canvas pb-[calc(5.5rem+env(safe-area-inset-bottom))] text-ink md:pb-12">
      <Header role={role} />
      <main key={pathname} className="animate-page">
        <Outlet />
      </main>
      {!hideBottomNav && <BottomNav role={role} />}
      <Toast />
      <ScrollRestoration />
    </div>
  )
}
