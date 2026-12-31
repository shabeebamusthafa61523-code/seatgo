import { KeyRound, Wrench } from 'lucide-react'
import { Link } from 'react-router-dom'
import { SignOutButton } from '@/components/auth/SignOutButton'
import { RoleSwitchLink } from '@/components/profile/RoleSwitchLink'
import { PasswordCard } from '@/components/profile/PasswordCard'
import { PersonalInfoCard } from '@/components/profile/PersonalInfoCard'
import { SavedLocationsCard } from '@/components/profile/SavedLocationsCard'
import { Card } from '@/components/ui/Card'
import { PageHeader } from '@/components/ui/PageHeader'
import { SegmentedControl } from '@/components/ui/SegmentedControl'
import { SkeletonList } from '@/components/ui/Skeleton'
import { ErrorState } from '@/components/ui/StateMessage'
import { Switch } from '@/components/ui/Switch'
import { usePassengerProfile, useUpdatePassengerProfile } from '@/hooks/useProfile'
import { PageContainer } from '@/layouts/PageContainer'
import { useAuthStore } from '@/stores/auth.store'
import { useUiStore } from '@/stores/ui.store'
import type { Language, PassengerProfile } from '@/types/profile'

const LANGUAGES: { value: Language; label: string }[] = [
  { value: 'en', label: 'English' },
  { value: 'ml', label: 'മലയാളം' },
  { value: 'hi', label: 'हिन्दी' },
]

export function ProfilePage() {
  const user = useAuthStore((state) => state.user)
  const showToast = useUiStore((state) => state.showToast)
  const { data: profile, error, refetch } = usePassengerProfile()
  const { mutate } = useUpdatePassengerProfile()

  // The route guard lets nobody in without an account.
  if (!user) return null

  const save = (changes: Partial<PassengerProfile>, message: string) =>
    mutate(changes, { onSuccess: () => showToast(message) })

  return (
    <PageContainer wide>
      <PageHeader title="Profile" />
      <div className="mb-4 flex items-center gap-4 rounded-card bg-primary-dark p-5 text-white">
        <span
          aria-hidden
          className="grid size-16 shrink-0 place-items-center rounded-full bg-accent text-2xl font-extrabold text-ink"
        >
          {user.name.charAt(0).toUpperCase()}
        </span>
        <div className="min-w-0">
          <p className="truncate text-xl font-extrabold tracking-tight">{user.name}</p>
          <p className="text-white/90">{user.phone}</p>
        </div>
      </div>
      <div className="grid gap-4 lg:grid-cols-2 lg:items-start">
        <div className="space-y-4">
          <PersonalInfoCard info={user} />
          <PasswordCard />
          {profile ? (
            <Card title="Language">
              <SegmentedControl
                label="Language"
                options={LANGUAGES}
                value={profile.language}
                onChange={(language) => save({ language }, 'Language saved')}
              />
              {profile.language !== 'en' && (
                <p className="mt-3 text-sm text-muted">
                  Your choice is saved. SeatGo is only available in English for now.
                </p>
              )}
            </Card>
          ) : error ? (
            <ErrorState error={error} onRetry={refetch} />
          ) : (
            <SkeletonList count={1} itemClassName="h-32" />
          )}
        </div>
        <div className="space-y-4">
          {profile ? (
            <>
              <SavedLocationsCard savedLocations={profile.savedLocations} />
              <Card title="Settings">
                <div className="divide-y divide-line">
                  <Switch
                    label="Ride updates"
                    description="Requests, confirmations and cancellations"
                    checked={profile.settings.rideUpdates}
                    onChange={(rideUpdates) =>
                      save({ settings: { ...profile.settings, rideUpdates } }, 'Settings saved')
                    }
                  />
                  <Switch
                    label="Tips"
                    description="Ways to get more from SeatGo"
                    checked={profile.settings.tips}
                    onChange={(tips) =>
                      save({ settings: { ...profile.settings, tips } }, 'Settings saved')
                    }
                  />
                </div>
              </Card>
            </>
          ) : (
            !error && <SkeletonList count={2} itemClassName="h-48" />
          )}
          <RoleSwitchLink to="driver" />
          <Card title="Provide other services">
            <div className="flex flex-col gap-2">
              <Link
                to="/assistance/provider"
                className="flex min-h-11 items-center gap-3 rounded-xl px-2 font-semibold transition hover:bg-mint"
              >
                <Wrench className="size-5 text-primary" aria-hidden />
                <span>Roadside assistance provider</span>
              </Link>
              <Link
                to="/rental/operator"
                className="flex min-h-11 items-center gap-3 rounded-xl px-2 font-semibold transition hover:bg-mint"
              >
                <KeyRound className="size-5 text-primary" aria-hidden />
                <span>Vehicle rental operator</span>
              </Link>
            </div>
          </Card>
          <SignOutButton />
        </div>
      </div>
    </PageContainer>
  )
}
