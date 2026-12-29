import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import * as driverService from '@/services/driver.service'

export function useDriverProfile() {
  return useQuery({ queryKey: ['driver', 'profile'], queryFn: driverService.getProfile })
}

export function useDriverReviews() {
  return useQuery({ queryKey: ['driver', 'reviews'], queryFn: driverService.getReviews })
}

export function useVehicles() {
  return useQuery({ queryKey: ['driver', 'vehicles'], queryFn: driverService.getVehicles })
}

/** Kept up to date by services/live.service, like the requests. */
export function useDriverRides() {
  return useQuery({ queryKey: ['driver', 'rides'], queryFn: driverService.getRides })
}

export function useBookingRequests() {
  return useQuery({ queryKey: ['driver', 'requests'], queryFn: driverService.getRequests })
}

export function useDriverDocuments() {
  return useQuery({ queryKey: ['driver', 'documents'], queryFn: driverService.getDocuments })
}

function useDriverMutation<Input, Result>(mutationFn: (input: Input) => Promise<Result>) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn,
    // Waiting for the refresh keeps buttons busy until the screen shows the change.
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['driver'] }),
    // A refusal often means that the screen is out of date.
    onError: () => void queryClient.invalidateQueries({ queryKey: ['driver'] }),
  })
}

export const useUpdateDriverProfile = () => useDriverMutation(driverService.updateProfile)
export const useSaveVehicle = () => useDriverMutation(driverService.saveVehicle)
export const useDeleteVehicle = () => useDriverMutation(driverService.deleteVehicle)
export const usePostRide = () => useDriverMutation(driverService.postRide)
export const useUpdateRide = () => useDriverMutation(driverService.updateRide)
export const useChangeRide = () => useDriverMutation(driverService.changeRide)
export const useAnswerRequest = () => useDriverMutation(driverService.answerRequest)
export const useCancelAccepted = () => useDriverMutation(driverService.cancelAccepted)
export const useSubmitDocument = () => useDriverMutation(driverService.submitDocument)
export const useRequestVerification = () => useDriverMutation(driverService.requestVerification)
