import { ShieldAlert } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { RideForm } from '@/components/driver/RideForm'
import { ButtonLink } from '@/components/ui/Button'
import { PageHeader } from '@/components/ui/PageHeader'
import { SkeletonList } from '@/components/ui/Skeleton'
import { ErrorState, StateMessage } from '@/components/ui/StateMessage'
import { useDriverProfile, usePostRide, useVehicles } from '@/hooks/useDriver'
import { PageContainer } from '@/layouts/PageContainer'
import { useRideDraftStore } from '@/stores/rideDraft.store'
import { useUiStore } from '@/stores/ui.store'
import type { DriverVehicle, PostRideInput } from '@/types/driver'

export function PostRidePage() {
  const profile = useDriverProfile()
  const vehicles = useVehicles()
  const error = profile.error ?? vehicles.error

  return (
    <PageContainer>
      <PageHeader title="Post a ride" description="Offer your empty seats" backTo="/driver" />
      {error ? (
        <ErrorState
          error={error}
          onRetry={() => {
            void profile.refetch()
            void vehicles.refetch()
          }}
        />
      ) : !profile.data || !vehicles.data ? (
        <SkeletonList count={3} itemClassName="h-52" />
      ) : profile.data.verificationStatus !== 'verified' ? (
        <StateMessage
          icon={ShieldAlert}
          title="You are not verified yet"
          body="SeatGo checks every driver’s papers before their first ride. Your profile shows what is missing."
        >
          <ButtonLink to="/driver/profile">Open profile</ButtonLink>
        </StateMessage>
      ) : (
        <NewRide vehicles={vehicles.data} />
      )}
    </PageContainer>
  )
}

function NewRide({ vehicles }: { vehicles: DriverVehicle[] }) {
  const navigate = useNavigate()
  const showToast = useUiStore((state) => state.showToast)
  const { draft, updateDraft, resetDraft } = useRideDraftStore()
  const { mutate, isPending, error } = usePostRide()

  function post(input: PostRideInput) {
    mutate(input, {
      onSuccess: (ride) => {
        resetDraft()
        showToast('Your ride is posted')
        void navigate(`/driver/rides/${ride.id}`, { replace: true })
      },
    })
  }

  return (
    <RideForm
      vehicles={vehicles}
      draft={draft}
      onChange={updateDraft}
      onSubmit={post}
      submitLabel="Post Ride"
      isPending={isPending}
      error={error}
    />
  )
}
