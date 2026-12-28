import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import * as driverService from '@/services/driver.service'

/** New booking requests can arrive at any time. */
const REQUESTS_REFRESH_MS = 5000

export function useDriverProfile() {
  return useQuery({ queryKey: ['driver', 'profile'], queryFn: driverService.getProfile })
}

export function useDriverReviews() {
  return useQuery({ queryKey: ['driver', 'reviews'], queryFn: driverService.getReviews })
}

export function useVehicles() {
  return useQuery({ queryKey: ['driver', 'vehicles'], queryFn: driverService.getVehicles })
}

export function useDriverRides() {
  return useQuery({
    queryKey: ['driver', 'rides'],
    queryFn: driverService.getRides,
    refetchInterval: REQUESTS_REFRESH_MS,
  })
}

export function useBookingRequests() {
  return useQuery({
    queryKey: ['driver', 'requests'],
    queryFn: driverService.getRequests,
    refetchInterval: REQUESTS_REFRESH_MS,
  })
}

function useDriverMutation<Input, Result>(mutationFn: (input: Input) => Promise<Result>) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn,
    // Waiting for the refresh keeps buttons busy until the screen shows the change.
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['driver'] }),
  })
}

export const useUpdateDriverProfile = () => useDriverMutation(driverService.updateProfile)
export const useSaveVehicle = () => useDriverMutation(driverService.saveVehicle)
export const usePostRide = () => useDriverMutation(driverService.postRide)
export const useChangeRide = () => useDriverMutation(driverService.changeRide)
export const useAnswerRequest = () => useDriverMutation(driverService.answerRequest)
