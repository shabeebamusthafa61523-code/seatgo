import { useState } from 'react'
import { ChevronRight, KeyRound, ScrollText, Truck, Wrench, type LucideIcon } from 'lucide-react'
import { Link } from 'react-router-dom'
import { Notice } from '@/components/service/Notice'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { PageHeader } from '@/components/ui/PageHeader'
import { SkeletonList } from '@/components/ui/Skeleton'
import { ErrorState } from '@/components/ui/StateMessage'
import { TextField } from '@/components/ui/TextField'
import { useAdminSettings, useUpdateAdminSettings } from '@/hooks/useAdmin'
import { PageContainer } from '@/layouts/PageContainer'
import { useUiStore } from '@/stores/ui.store'
import type { PlatformSettings } from '@/types/admin'

const SERVICES: Array<{ key: keyof PlatformSettings['services']; label: string; description: string }> = [
  { key: 'rides', label: 'Rides', description: 'Shared passenger rides and driver publishing' },
  { key: 'goods', label: 'Goods transport', description: 'Goods vehicle bookings and quotes' },
  { key: 'rental', label: 'Vehicle rental', description: 'Chauffeur-driven and self-drive rentals' },
  { key: 'assistance', label: 'Vehicle assistance', description: 'Roadside help and towing dispatch' },
]

export function AdminSettingsPage() {
  const { data, error, refetch } = useAdminSettings()

  return (
    <PageContainer wide>
      <PageHeader title="Platform settings" backTo="/admin" />
      {error ? (
        <ErrorState error={error} onRetry={refetch} />
      ) : !data ? (
        <SkeletonList count={3} itemClassName="h-40" />
      ) : (
        <div className="space-y-5">
          <ServicesCard settings={data} />
          <MaintenanceCard settings={data} />
          <SupportCard settings={data} />
          <ServiceLinksCard />
        </div>
      )}
    </PageContainer>
  )
}

function ServicesCard({ settings }: { settings: PlatformSettings }) {
  const update = useUpdateAdminSettings()
  const showToast = useUiStore((state) => state.showToast)

  async function toggle(key: keyof PlatformSettings['services'], label: string) {
    const next = !settings.services[key]
    await update.mutateAsync({ services: { [key]: next } })
    showToast(`${label} ${next ? 'enabled' : 'disabled'}`)
  }

  return (
    <Card title="Service availability">
      <ul className="divide-y divide-line">
        {SERVICES.map(({ key, label, description }) => {
          const enabled = settings.services[key]
          return (
            <li key={key} className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <p className="font-bold">{label}</p>
                  <Badge tone={enabled ? 'green' : 'grey'}>{enabled ? 'On' : 'Off'}</Badge>
                </div>
                <p className="text-sm text-muted">{description}</p>
              </div>
              <Button
                variant={enabled ? 'secondary' : 'primary'}
                loading={update.isPending}
                onClick={() => void toggle(key, label)}
              >
                {enabled ? 'Turn off' : 'Turn on'}
              </Button>
            </li>
          )
        })}
      </ul>
    </Card>
  )
}

function MaintenanceCard({ settings }: { settings: PlatformSettings }) {
  const update = useUpdateAdminSettings()
  const showToast = useUiStore((state) => state.showToast)
  const [message, setMessage] = useState(settings.maintenance.message)
  const enabled = settings.maintenance.enabled

  async function save(nextEnabled: boolean) {
    const trimmed = message.trim()
    if (nextEnabled && !trimmed) {
      showToast('Enter a maintenance message first')
      return
    }
    await update.mutateAsync({ maintenance: { enabled: nextEnabled, message: trimmed } })
    showToast(nextEnabled ? 'Maintenance mode enabled' : 'Maintenance mode disabled')
  }

  return (
    <Card title="Maintenance mode">
      <div className="space-y-4">
        <Notice tone={enabled ? 'warning' : 'info'}>
          {enabled
            ? 'Maintenance mode is ON. Users see the notice below.'
            : 'Maintenance mode is OFF. Platform is operating normally.'}
        </Notice>
        <TextField
          label="Banner message"
          placeholder="We are upgrading SeatGo and will be back shortly."
          value={message}
          maxLength={300}
          onChange={(event) => setMessage(event.target.value)}
        />
        <div className="flex flex-wrap gap-3">
          <Button
            variant={enabled ? 'secondary' : 'danger'}
            loading={update.isPending}
            onClick={() => void save(!enabled)}
          >
            {enabled ? 'Disable maintenance mode' : 'Enable maintenance mode'}
          </Button>
          {enabled && (
            <Button variant="secondary" loading={update.isPending} onClick={() => void save(true)}>
              Update message
            </Button>
          )}
        </div>
      </div>
    </Card>
  )
}

function SupportCard({ settings }: { settings: PlatformSettings }) {
  const update = useUpdateAdminSettings()
  const showToast = useUiStore((state) => state.showToast)
  const [phone, setPhone] = useState(settings.support.phone)
  const [email, setEmail] = useState(settings.support.email)
  const [whatsapp, setWhatsapp] = useState(settings.support.whatsapp)
  const [emergencyPhone, setEmergencyPhone] = useState(settings.support.emergencyPhone)
  const [termsVersion, setTermsVersion] = useState(settings.termsVersion)

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault()
    await update.mutateAsync({
      support: { phone, email, whatsapp, emergencyPhone },
      termsVersion: termsVersion.trim() || 'v1',
    })
    showToast('Support details saved')
  }

  return (
    <Card title="Support & contact details">
      <form className="grid gap-4 sm:grid-cols-2" onSubmit={(event) => void handleSubmit(event)}>
        <TextField
          label="Support phone"
          placeholder="+91 98765 43210"
          value={phone}
          onChange={(event) => setPhone(event.target.value)}
        />
        <TextField
          label="Support email"
          type="email"
          placeholder="support@seatgo.in"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
        />
        <TextField
          label="WhatsApp number or link"
          placeholder="https://wa.me/919876543210"
          value={whatsapp}
          onChange={(event) => setWhatsapp(event.target.value)}
        />
        <TextField
          label="Emergency helpline"
          placeholder="112"
          value={emergencyPhone}
          onChange={(event) => setEmergencyPhone(event.target.value)}
        />
        <TextField
          label="Terms version"
          placeholder="v1"
          value={termsVersion}
          onChange={(event) => setTermsVersion(event.target.value)}
        />
        <div className="flex items-end sm:col-span-2">
          <Button type="submit" loading={update.isPending}>
            Save details
          </Button>
        </div>
      </form>
    </Card>
  )
}

function ServiceLinksCard() {
  return (
    <Card title="Service-specific settings">
      <div className="grid gap-3 sm:grid-cols-2">
        <SettingLink to="/admin/rentals/settings" icon={KeyRound} label="Rental settings & categories" />
        <SettingLink to="/admin/assistance/settings" icon={Wrench} label="Assistance services & areas" />
        <SettingLink to="/admin/goods/categories" icon={Truck} label="Goods categories & pricing" />
        <SettingLink to="/admin/activity" icon={ScrollText} label="Admin activity log" />
      </div>
    </Card>
  )
}

function SettingLink({ to, icon: Icon, label }: { to: string; icon: LucideIcon; label: string }) {
  return (
    <Link
      to={to}
      className="flex min-h-14 items-center gap-3 rounded-card border border-line bg-white p-3 font-semibold transition hover:bg-canvas"
    >
      <Icon className="size-5 text-primary" aria-hidden />
      <span className="flex-1">{label}</span>
      <ChevronRight className="size-5 text-muted" aria-hidden />
    </Link>
  )
}
