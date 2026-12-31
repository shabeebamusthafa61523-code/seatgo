import { useState } from 'react'
import { ChevronRight, Siren } from 'lucide-react'
import { Link } from 'react-router-dom'
import { AssistanceBadge } from '@/components/assistance/AssistanceBadge'
import { ServiceCard } from '@/components/assistance/ServiceCard'
import { VehicleChooser } from '@/components/assistance/VehicleChooser'
import { EmergencyNotice } from '@/components/service/EmergencyNotice'
import { LocationPicker, type PickedLocation } from '@/components/service/LocationPicker'
import { QueryStates } from '@/components/service/QueryStates'
import { ButtonLink } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { PageHeader } from '@/components/ui/PageHeader'
import { Section } from '@/components/ui/Section'
import { StateMessage } from '@/components/ui/StateMessage'
import { useServiceQuery } from '@/hooks/useService'
import { PageContainer } from '@/layouts/PageContainer'
import { isAssistanceOver, isHeld, toNear } from '@/lib/assistance'
import { formatDateTime } from '@/lib/goods'
import { customerApi } from '@/services/assistance.api'

export function AssistanceHomePage() {
  const [location, setLocation] = useState<PickedLocation>({ landmark: '' })
  const services = useServiceQuery(customerApi.services, undefined, toNear(location.pin))
  const requests = useServiceQuery(customerApi.requests, undefined, { page: 1 })
  const open = requests.data?.items.find(({ status }) => !isAssistanceOver(status))
  const state = { location }

  return (
    <PageContainer wide>
      <PageHeader
        title="Vehicle assistance"
        description="Help on the road for your vehicle"
        action={
          !open && (
            <ButtonLink to="/assistance/new" state={state}>
              <Siren className="size-5" aria-hidden />
              Get help now
            </ButtonLink>
          )
        }
      />
      <EmergencyNotice />
      {open && (
        <Link
          to={`/assistance/requests/${open.id}`}
          className="mb-6 flex min-h-18 items-center gap-3 rounded-card bg-primary p-4 text-white shadow-card"
        >
          <span className="min-w-0 flex-1">
            <span className="block font-bold">You have an open request</span>
            <span className="block text-sm">{open.service.name}</span>
          </span>
          <AssistanceBadge status={open.status} />
          <ChevronRight className="size-5 shrink-0" aria-hidden />
        </Link>
      )}
      <div className="grid items-start gap-6 lg:grid-cols-[1fr_360px]">
        <Section title="What do you need?">
          <QueryStates query={services}>
            {(all) => {
              const shown = all.filter((service) => !isHeld(service))
              return shown.length === 0 ? (
                <StateMessage icon={Siren} title="No services yet" body="SeatGo has not opened any assistance services." />
              ) : (
                <ul className="grid gap-3 sm:grid-cols-2">
                  {shown.map((service) => (
                    <li key={service.key}>
                      <ServiceCard service={service} state={state} />
                    </li>
                  ))}
                </ul>
              )
            }}
          </QueryStates>
        </Section>
        <div className="space-y-4">
          <Card title="Where is your vehicle?">
            <LocationPicker label="Place or landmark" value={location} onChange={setLocation} />
          </Card>
          <Card title="Your vehicles">
            <VehicleChooser />
          </Card>
          <Card title="Earlier requests">
            <QueryStates query={requests}>
              {({ items }) =>
                items.length === 0 ? (
                  <p className="text-sm text-muted">Your requests will appear here.</p>
                ) : (
                  <>
                    <ul className="divide-y divide-line">
                      {items.slice(0, 3).map(({ id, service, status, createdAt }) => (
                        <li key={id}>
                          <Link to={`/assistance/requests/${id}`} className="flex min-h-14 items-center gap-3 py-2">
                            <span className="min-w-0 flex-1">
                              <span className="block font-semibold">{service.name}</span>
                              <span className="block text-sm text-muted">{formatDateTime(createdAt)}</span>
                            </span>
                            <AssistanceBadge status={status} />
                          </Link>
                        </li>
                      ))}
                    </ul>
                    <ButtonLink to="/assistance/requests" variant="secondary" className="mt-3 w-full">
                      See all
                    </ButtonLink>
                  </>
                )
              }
            </QueryStates>
          </Card>
        </div>
      </div>
      <p className="mt-8 text-center text-sm text-muted">
        Do you repair or tow vehicles?{' '}
        <Link to="/assistance/provider" className="font-bold text-primary-dark underline">
          Work with SeatGo
        </Link>
      </p>
    </PageContainer>
  )
}
