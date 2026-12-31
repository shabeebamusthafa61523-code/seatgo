import { Construction, FlaskConical, WifiOff } from 'lucide-react'
import { Outlet } from 'react-router-dom'
import { EmergencyNotice } from '@/components/service/EmergencyNotice'
import { ServiceNav, type ServiceNavItem } from '@/components/service/ServiceNav'
import { ButtonLink } from '@/components/ui/Button'
import { StateMessage } from '@/components/ui/StateMessage'
import { isServiceOpen, usesSamples, type ServiceName } from '@/config/services'
import { useOnline } from '@/hooks/useOnline'
import { usePlatformStatus } from '@/hooks/usePlatformStatus'
import { PageContainer } from '@/layouts/PageContainer'

const NAMES: Record<ServiceName, string> = {
  assistance: 'Vehicle Assistance',
  rental: 'Vehicle Rental',
}

interface ServiceLayoutProps {
  service: ServiceName
  nav: ServiceNavItem[]
  /** Where to go while the service is closed. */
  homePath?: string
}

/** The colour and menu of a service. Says so when its API does not exist yet. */
export function ServiceLayout({ service, nav, homePath = '/' }: ServiceLayoutProps) {
  const isOnline = useOnline()
  const { data: platform } = usePlatformStatus()
  const isAdminArea = homePath.startsWith('/admin')

  if (!isServiceOpen(service)) {
    return (
      <div data-service={service}>
        <PageContainer>
          {service === 'assistance' && homePath === '/' && <EmergencyNotice />}
          <StateMessage
            icon={Construction}
            title={`${NAMES[service]} is not open yet`}
            body="This part of SeatGo is still being built. Nothing can be requested or booked here."
          >
            <ButtonLink to={homePath}>Go back</ButtonLink>
          </StateMessage>
        </PageContainer>
      </div>
    )
  }

  if (!isAdminArea && platform && platform.services[service] === false) {
    return (
      <div data-service={service}>
        <PageContainer>
          {service === 'assistance' && <EmergencyNotice />}
          <StateMessage
            icon={Construction}
            title={`${NAMES[service]} is temporarily unavailable`}
            body="An administrator has paused this service. Please check back later."
          >
            <ButtonLink to="/">Go back home</ButtonLink>
          </StateMessage>
        </PageContainer>
      </div>
    )
  }

  return (
    <div data-service={service}>
      {usesSamples(service) && (
        <p className="flex items-center justify-center gap-2 bg-accent p-2 text-center text-sm font-bold text-ink">
          <FlaskConical className="size-4 shrink-0" aria-hidden />
          Sample data. Nothing here is real and nothing is sent.
        </p>
      )}
      {!isOnline && (
        <p role="alert" className="flex items-center justify-center gap-2 bg-danger p-2 text-sm font-bold text-white">
          <WifiOff className="size-4 shrink-0" aria-hidden />
          You are offline. What you see may be old.
        </p>
      )}
      <ServiceNav label={NAMES[service]} items={nav} />
      <Outlet />
    </div>
  )
}
