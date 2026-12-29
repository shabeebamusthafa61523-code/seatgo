import { useState } from 'react'
import { MapPinOff } from 'lucide-react'
import { useNavigate, useParams } from 'react-router-dom'
import { RideForm } from '@/components/driver/RideForm'
import { ButtonLink } from '@/components/ui/Button'
import { PageHeader } from '@/components/ui/PageHeader'
import { SkeletonList } from '@/components/ui/Skeleton'
import { ErrorState, StateMessage } from '@/components/ui/StateMessage'
import { useDriverRides, useUpdateRide, useVehicles } from '@/hooks/useDriver'
import { PageContainer } from '@/layouts/PageContainer'
import { toDraft } from '@/lib/driverRide'
import { useUiStore } from '@/stores/ui.store'
import type { DriverRide, DriverVehicle } from '@/types/driver'

export function EditRidePage() {
  const { rideId } = useParams()
  const rides = useDriverRides()
  const vehicles = useVehicles()
  const error = rides.error ?? vehicles.error
  const ride = rides.data?.find(({ id }) => id === rideId)

  return (
    <PageContainer>
      <PageHeader title="Edit ride" backTo={`/driver/rides/${rideId}`} />
      {error ? (
        <ErrorState
          error={error}
          onRetry={() => {
            void rides.refetch()
            void vehicles.refetch()
          }}
        />
      ) : !rides.data || !vehicles.data ? (
        <SkeletonList count={3} itemClassName="h-52" />
      ) : ride?.status !== 'scheduled' ? (
        <StateMessage
          icon={MapPinOff}
          title="This ride cannot be edited"
          body="Only rides that have not started can be changed."
        >
          <ButtonLink to="/driver/rides">My Rides</ButtonLink>
        </StateMessage>
      ) : (
        <EditRide key={ride.id} ride={ride} vehicles={vehicles.data} />
      )}
    </PageContainer>
  )
}

function EditRide({ ride, vehicles }: { ride: DriverRide; vehicles: DriverVehicle[] }) {
  const navigate = useNavigate()
  const showToast = useUiStore((state) => state.showToast)
  const [draft, setDraft] = useState(() => toDraft(ride))
  const { mutate, isPending, error } = useUpdateRide()

  return (
    <RideForm
      original={ride}
      vehicles={vehicles}
      draft={draft}
      onChange={(changes) => setDraft((current) => ({ ...current, ...changes }))}
      onSubmit={(input) =>
        mutate(
          { id: ride.id, ...input },
          {
            onSuccess: () => {
              showToast('Ride updated')
              void navigate(`/driver/rides/${ride.id}`, { replace: true })
            },
          },
        )
      }
      submitLabel="Save changes"
      isPending={isPending}
      error={error}
    />
  )
}
