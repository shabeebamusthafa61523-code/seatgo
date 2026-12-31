import { OfferCard } from '@/components/assistance/OfferCard'
import { Notice } from '@/components/service/Notice'
import { QueryStates } from '@/components/service/QueryStates'
import { StatTiles } from '@/components/service/StatTiles'
import { ButtonLink } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { PageHeader } from '@/components/ui/PageHeader'
import { Section } from '@/components/ui/Section'
import { Switch } from '@/components/ui/Switch'
import { usePositionSharing } from '@/hooks/usePositionSharing'
import { useServiceAction, useServiceQuery } from '@/hooks/useService'
import { ProviderGate } from '@/pages/assistance/provider/ProviderGate'
import { formatRupees } from '@/lib/format'
import { providerApi } from '@/services/assistance.api'
import { useUiStore } from '@/stores/ui.store'
import type { AssistanceProvider } from '@/types/assistance'

export const ProviderDashboardPage = () => (
  <ProviderGate>{(provider) => <Dashboard provider={provider} />}</ProviderGate>
)

function Dashboard({ provider }: { provider: AssistanceProvider }) {
  const { status, isOnline, isSuspended, skills, rating } = provider
  const showToast = useUiStore((state) => state.showToast)
  const setOnline = useServiceAction(providerApi.setOnline)
  const dashboard = useServiceQuery(providerApi.dashboard)
  const offers = useServiceQuery(providerApi.offers, undefined, undefined, {
    enabled: isOnline,
    refreshMs: 10_000,
  })
  const problem = usePositionSharing(isOnline)
  const verified = skills.filter((skill) => skill.status === 'verified')
  const canWork = status === 'verified' && verified.length > 0 && !isSuspended

  async function toggle(next: boolean) {
    try {
      await setOnline(undefined, { isOnline: next })
      showToast(next ? 'You are online' : 'You are offline')
    } catch (error) {
      showToast(error instanceof Error ? error.message : 'Could not change this')
    }
  }

  return (
    <div className="space-y-5">
      <PageHeader title="Assistance work" description={provider.businessName ?? provider.contactName} />
      {isSuspended && (
        <Notice tone="danger">SeatGo has suspended you from assistance work. {provider.suspensionReason}</Notice>
      )}
      {canWork ? (
        <Card>
          <Switch
            label={isOnline ? 'You are online' : 'You are offline'}
            description={
              isOnline
                ? 'You get offers. SeatGo uses your position to find jobs near you.'
                : 'Go online to get offers.'
            }
            checked={isOnline}
            onChange={(next) => void toggle(next)}
          />
          {problem && <p className="mt-2 text-sm font-semibold text-danger">{problem}</p>}
        </Card>
      ) : (
        !isSuspended && (
          <Notice tone="warning">
            <p>
              {status === 'pending'
                ? 'SeatGo is checking your registration. You can go online after that.'
                : 'Finish your verification to get offers.'}
            </p>
            <ButtonLink to="/assistance/provider/verification" variant="accent" className="mt-3">
              See verification
            </ButtonLink>
          </Notice>
        )
      )}
      <QueryStates query={dashboard}>
        {({ activeJobId, completed, earningsThisMonth }) => (
          <>
            {activeJobId && (
              <ButtonLink to={`/assistance/provider/jobs/${activeJobId}`} className="w-full">
                Open your active job
              </ButtonLink>
            )}
            <StatTiles
              items={[
                ['Active jobs', activeJobId ? '1' : '0'],
                ['Jobs done', completed.toLocaleString('en-IN')],
                ['Earned this month', formatRupees(earningsThisMonth)],
                ['Rating', completed > 0 ? rating.toFixed(1) : 'New'],
              ]}
            />
          </>
        )}
      </QueryStates>
      {isOnline && (
        <Section title="Offers">
          <QueryStates query={offers}>
            {(items) =>
              items.length === 0 ? (
                <p className="text-sm text-muted">No offers right now. New ones appear by themselves.</p>
              ) : (
                <ul className="space-y-3">
                  {items.map((offer) => (
                    <li key={offer.id}>
                      <OfferCard offer={offer} />
                    </li>
                  ))}
                </ul>
              )
            }
          </QueryStates>
        </Section>
      )}
      <Card title="Approved services">
        {verified.length > 0 ? (
          <p>{verified.map(({ name }) => name).join(', ')}</p>
        ) : (
          <p className="text-sm text-muted">None yet.</p>
        )}
      </Card>
    </div>
  )
}
