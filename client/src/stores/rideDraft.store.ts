import { create } from 'zustand'
import { defaultSearchDate } from '@/lib/date'
import type { RideDraft } from '@/lib/driverRide'

interface RideDraftState {
  draft: RideDraft
  updateDraft: (changes: Partial<RideDraft>) => void
  resetDraft: () => void
}

const createDraft = (): RideDraft => ({
  from: null,
  to: null,
  stops: [],
  date: defaultSearchDate(),
  time: '',
  vehicleId: null,
  totalSeats: null,
  offeredSeats: null,
  fare: '',
  luggage: 'small',
  instructions: '',
})

/** Keeps the post-a-ride form while the driver visits another page, such as adding a vehicle. */
export const useRideDraftStore = create<RideDraftState>()((set) => ({
  draft: createDraft(),
  updateDraft: (changes) => set(({ draft }) => ({ draft: { ...draft, ...changes } })),
  resetDraft: () => set({ draft: createDraft() }),
}))
