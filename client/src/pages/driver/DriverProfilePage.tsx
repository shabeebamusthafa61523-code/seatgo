import { useRef, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { Camera } from 'lucide-react'
import { SignOutButton } from '@/components/auth/SignOutButton'
import { ExperienceCard } from '@/components/driver/ExperienceCard'
import { LicenceCard } from '@/components/driver/LicenceCard'
import { ReviewsCard } from '@/components/driver/ReviewsCard'
import { VehiclesCard } from '@/components/driver/VehiclesCard'
import { VerificationCard } from '@/components/driver/VerificationCard'
import { PasswordCard } from '@/components/profile/PasswordCard'
import { PersonalInfoCard } from '@/components/profile/PersonalInfoCard'
import { RoleSwitchLink } from '@/components/profile/RoleSwitchLink'
import { DriverPhoto } from '@/components/rides/DriverPhoto'
import { Rating } from '@/components/rides/DriverSummary'
import { PageHeader } from '@/components/ui/PageHeader'
import { SkeletonList } from '@/components/ui/Skeleton'
import { ErrorState } from '@/components/ui/StateMessage'
import { useDriverProfile, useVehicles } from '@/hooks/useDriver'
import { PageContainer } from '@/layouts/PageContainer'
import { uploadFile } from '@/services/upload.service'
import { updateProfilePhoto } from '@/services/user.service'
import { useAuthStore } from '@/stores/auth.store'
import { useUiStore } from '@/stores/ui.store'
import type { DriverProfile } from '@/types/driver'

export function DriverProfilePage() {
  const profile = useDriverProfile()
  const vehicles = useVehicles()
  const user = useAuthStore((state) => state.user)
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
            <div className="min-w-0 space-y-4">
              <VerificationCard profile={profile.data} vehicles={vehicles.data} />
              {user && <PersonalInfoCard info={user} />}
              <LicenceCard
                licence={profile.data.licence}
                isVerified={profile.data.verificationStatus === 'verified'}
              />
              <ExperienceCard profile={profile.data} />
            </div>
            <div className="min-w-0 space-y-4">
              <VehiclesCard vehicles={vehicles.data} />
              <ReviewsCard profile={profile.data} />
              <PasswordCard />
              <RoleSwitchLink to="goods" />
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
  const inputRef = useRef<HTMLInputElement>(null)
  const queryClient = useQueryClient()
  const showToast = useUiStore((state) => state.showToast)
  const [isUploading, setIsUploading] = useState(false)

  async function onFileSelected(file: File | undefined) {
    if (!file) return
    setIsUploading(true)
    try {
      const uploaded = await uploadFile(file, 'profile_photo')
      if (!uploaded.secureUrl) throw new Error('Could not save profile photo.')
      await updateProfilePhoto(uploaded.secureUrl)
      await queryClient.invalidateQueries({ queryKey: ['driver', 'profile'] })
      showToast('Profile photo updated')
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not upload photo')
    } finally {
      setIsUploading(false)
      if (inputRef.current) inputRef.current.value = ''
    }
  }

  return (
    <div className="mb-4 flex items-center gap-4 rounded-card bg-primary-dark p-5 text-white">
      <div className="relative shrink-0">
        <DriverPhoto driver={profile} className="size-20" />
        <button
          type="button"
          disabled={isUploading}
          aria-label="Change profile photo"
          onClick={() => inputRef.current?.click()}
          className="absolute -right-1 -bottom-1 grid size-8 place-items-center rounded-full bg-white text-primary-dark shadow disabled:opacity-60"
        >
          <Camera className="size-4" aria-hidden />
        </button>
        <input
          ref={inputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          className="hidden"
          onChange={(event) => void onFileSelected(event.target.files?.[0])}
        />
      </div>
      <div className="min-w-0">
        <p className="truncate text-xl font-extrabold tracking-tight">{profile.name}</p>
        <p className="text-white/90">{profile.phone}</p>
        <Rating value={profile.rating} />
      </div>
    </div>
  )
}
