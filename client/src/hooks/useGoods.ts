import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import * as driverService from '@/services/driver.service'
import * as goodsService from '@/services/goods.service'
import { uploadFile } from '@/services/upload.service'
import type { GoodsDocumentKind, GoodsStatus, PricingMode } from '@/types/goods'

// Under "driver", so that live updates and licence changes reload these too.
const KEY = ['driver', 'goods']

export function useGoodsProvider() {
  return useQuery({ queryKey: [...KEY, 'profile'], queryFn: goodsService.getProvider })
}

export function useGoodsVehicles(enabled = true) {
  return useQuery({ queryKey: [...KEY, 'vehicles'], queryFn: goodsService.getVehicles, enabled })
}

export function useGoodsDocuments(enabled = true) {
  return useQuery({ queryKey: [...KEY, 'documents'], queryFn: goodsService.getDocuments, enabled })
}

export function useGoodsCategories() {
  return useQuery({ queryKey: ['goods', 'categories'], queryFn: goodsService.getCategories })
}

function useGoodsMutation<Input, Result>(mutationFn: (input: Input) => Promise<Result>) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn,
    // Waiting for the refresh keeps buttons busy until the screen shows the change.
    onSuccess: () => queryClient.invalidateQueries({ queryKey: KEY }),
    // A refusal often means that the screen is out of date.
    onError: () => void queryClient.invalidateQueries({ queryKey: KEY }),
  })
}

export const useRegisterProvider = () => useGoodsMutation(goodsService.registerProvider)
export const useUpdateAreas = () => useGoodsMutation(goodsService.updateAreas)
export const useSetAvailability = () => useGoodsMutation(goodsService.setAvailability)
export const useRequestGoodsVerification = () => useGoodsMutation(goodsService.requestVerification)
export const useSaveGoodsVehicle = () => useGoodsMutation(goodsService.saveVehicle)
export const useDeleteGoodsVehicle = () => useGoodsMutation(goodsService.deleteVehicle)

interface UploadInput {
  file: File
  kind: GoodsDocumentKind
  vehicleId: string
  expiresOn?: string
}

/** Uploads a paper privately and sends it for checking. */
export const useUploadGoodsDocument = () =>
  useGoodsMutation(async ({ file, ...input }: UploadInput) => {
    const { id } = await uploadFile(file, input.kind)
    return goodsService.submitDocument({ ...input, fileId: id })
  })

export const useUploadLicence = () =>
  useGoodsMutation(async (file: File) => {
    const { id } = await uploadFile(file, 'driving_licence')
    return driverService.submitDocument({ kind: 'driving_licence', fileId: id })
  })

/* Requests, Quotes & Jobs */

export function useGoodsRequests(params: { mode?: PricingMode; page?: number; limit?: number } = {}) {
  return useQuery({
    queryKey: [...KEY, 'requests', params],
    queryFn: () => goodsService.getRequests(params),
  })
}

export function useGoodsRequest(code: string) {
  return useQuery({
    queryKey: [...KEY, 'request', code],
    queryFn: () => goodsService.getRequest(code),
    enabled: Boolean(code),
  })
}

export function useGoodsJobs(params: { status?: GoodsStatus; page?: number; limit?: number } = {}) {
  return useQuery({
    queryKey: [...KEY, 'jobs', params],
    queryFn: () => goodsService.getJobs(params),
  })
}

export function useGoodsJob(code: string) {
  return useQuery({
    queryKey: [...KEY, 'job', code],
    queryFn: () => goodsService.getJob(code),
    enabled: Boolean(code),
  })
}

export const useAcceptGoodsRequest = () => useGoodsMutation(goodsService.acceptRequest)
export const useDeclineGoodsRequest = () => useGoodsMutation(goodsService.declineRequest)
export const useSubmitGoodsQuote = () => useGoodsMutation(goodsService.submitQuote)
export const useWithdrawGoodsQuote = () => useGoodsMutation(goodsService.withdrawQuote)
export const useSetGoodsJobStatus = () => useGoodsMutation(goodsService.setJobStatus)
export const useAddGoodsProof = () => useGoodsMutation(goodsService.addProof)
export const useCancelGoodsJob = () => useGoodsMutation(goodsService.cancelJob)
