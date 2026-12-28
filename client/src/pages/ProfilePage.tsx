import { SignOutButton } from '@/components/auth/SignOutButton'
import { RoleSwitchLink } from '@/components/profile/RoleSwitchLink'
import { PersonalInfoCard } from '@/components/profile/PersonalInfoCard'
import { SavedLocationsCard } from '@/components/profile/SavedLocationsCard'
import { Card } from '@/components/ui/Card'
import { PageHeader } from '@/components/ui/PageHeader'
import { SegmentedControl } from '@/components/ui/SegmentedControl'
import { Switch } from '@/components/ui/Switch'
import { PageContainer } from '@/layouts/PageContainer'
import { useProfileStore, type Language } from '@/stores/profile.store'

const LANGUAGES: { value: Language; label: string }[] = [
  { value: 'en', label: 'English' },
  { value: 'ml', label: 'മലയാളം' },
  { value: 'hi', label: 'हिन्दी' },
]

export function ProfilePage() {
  const { info, language, setLanguage, settings, updateSettings } = useProfileStore()

  return (
    <PageContainer wide>
      <PageHeader title="Profile" />
      <div className="mb-4 flex items-center gap-4 rounded-card bg-primary-dark p-5 text-white">
        <span
          aria-hidden
          className="grid size-16 shrink-0 place-items-center rounded-full bg-accent text-2xl font-extrabold text-ink"
        >
          {info.name.charAt(0).toUpperCase()}
        </span>
        <div className="min-w-0">
          <p className="truncate text-xl font-extrabold tracking-tight">{info.name}</p>
          <p className="text-white/90">{info.phone}</p>
        </div>
      </div>
      <div className="grid gap-4 lg:grid-cols-2 lg:items-start">
        <div className="space-y-4">
          <PersonalInfoCard />
          <Card title="Language">
            <SegmentedControl
              label="Language"
              options={LANGUAGES}
              value={language}
              onChange={setLanguage}
            />
            {language !== 'en' && (
              <p className="mt-3 text-sm text-muted">
                Your choice is saved. SeatGo is only available in English for now.
              </p>
            )}
          </Card>
        </div>
        <div className="space-y-4">
          <SavedLocationsCard />
          <Card title="Settings">
            <div className="divide-y divide-line">
              <Switch
                label="Ride updates"
                description="Requests, confirmations and cancellations"
                checked={settings.rideUpdates}
                onChange={(rideUpdates) => updateSettings({ rideUpdates })}
              />
              <Switch
                label="Tips"
                description="Ways to get more from SeatGo"
                checked={settings.tips}
                onChange={(tips) => updateSettings({ tips })}
              />
            </div>
          </Card>
          <RoleSwitchLink to="driver" />
          <SignOutButton />
        </div>
      </div>
    </PageContainer>
  )
}
