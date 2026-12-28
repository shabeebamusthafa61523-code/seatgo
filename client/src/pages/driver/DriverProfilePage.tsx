import { Camera } from 'lucide-react'
import { SignOutButton } from '@/components/auth/SignOutButton'
import { DriverInfoCard } from '@/components/driver/DriverInfoCard'
import { LicenceCard } from '@/components/driver/LicenceCard'
import { PhotoButton } from '@/components/driver/PhotoButton'
import { ReviewsCard } from '@/components/driver/ReviewsCard'
import { VehiclesCard } from '@/components/driver/VehiclesCard'
import { VerificationCard } from '@/components/driver/VerificationCard'
import { RoleSwitchLink } from '@/components/profile/RoleSwitchLink'
import { DriverPhoto } from '@/components/rides/DriverPhoto'
import { Rating } from '@/components/rides/DriverSummary'
import { PageHeader } from '@/components/ui/PageHeader'
import { SkeletonList } from '@/components/ui/Skeleton'
import { ErrorState } from '@/components/ui/StateMessage'
import { useDriverProfile, useUpdateDriverProfile, useVehicles } from '@/hooks/useDriver'
import { PageContainer } from '@/layouts/PageContainer'
import { useUiStore } from '@/stores/ui.store'
import type { DriverProfile } from '@/types/driver'

export function DriverProfilePage() {
  const profile = useDriverProfile()
  const vehicles = useVehicles()
  const error = profile.error ?? vehicles.error

  return (
    <PageContainer wide>
      <PageHeader title="Profile" />
      {error ? (
        <ErrorState
          error={error}
          onRetry={() => {
            void profile.refetch()
            void vehicles.refetch()
          }}
        />
      ) : !profile.data || !vehicles.data ? (
        <SkeletonList count={3} itemClassName="h-40" />
      ) : (
        <>
          <ProfileBanner profile={profile.data} />
          <div className="grid gap-4 lg:grid-cols-2 lg:items-start">
            <div className="space-y-4">
              <VerificationCard profile={profile.data} vehicles={vehicles.data} />
              <DriverInfoCard profile={profile.data} />
              <LicenceCard licence={profile.data.licence} />
            </div>
            <div className="space-y-4">
              <VehiclesCard vehicles={vehicles.data} />
              <ReviewsCard profile={profile.data} />
              <RoleSwitchLink to="passenger" />
              <SignOutButton />
            </div>
          </div>
        </>
      )}
    </PageContainer>
  )
}

function ProfileBanner({ profile }: { profile: DriverProfile }) {
  const showToast = useUiStore((state) => state.showToast)
  const { mutate } = useUpdateDriverProfile()

  function savePhoto(photoUrl: string) {
    mutate(
      { photoUrl },
      {
        onSuccess: () => showToast('Photo updated'),
        onError: (error) => showToast(error.message),
      },
    )
  }

  return (
    <div className="mb-4 flex items-center gap-4 rounded-card bg-primary-dark p-5 text-white">
      <PhotoButton
        onPhoto={savePhoto}
        onError={showToast}
        className="relative block shrink-0 rounded-full"
      >
        <DriverPhoto driver={profile} className="size-20" />
        <span className="absolute -right-1 -bottom-1 grid size-9 place-items-center rounded-full bg-accent text-ink ring-2 ring-primary-dark">
          <Camera className="size-[18px]" aria-hidden />
        </span>
        <span className="sr-only">Change profile photo</span>
      </PhotoButton>
      <div className="min-w-0">
        <p className="truncate text-xl font-extrabold tracking-tight">{profile.name}</p>
        <p className="text-white/90">{profile.phone}</p>
        <Rating value={profile.rating} />
      </div>
    </div>
  )
}
