import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { defaultSearchDate } from '@/lib/date'
import type { PlaceId, SearchDraft, SearchQuery } from '@/types/ride'

const MAX_RECENT = 4

export interface RecentSearch {
  from: PlaceId
  to: PlaceId
}

interface SearchState {
  draft: SearchDraft
  recent: RecentSearch[]
  setDraft: (draft: SearchDraft) => void
  addRecent: (query: SearchQuery) => void
  clearRecent: () => void
}

export const useSearchStore = create<SearchState>()(
  persist(
    (set) => ({
      draft: { from: 'perinthalmanna', to: null, date: defaultSearchDate(), passengers: 1 },
      recent: [
        { from: 'perinthalmanna', to: 'kozhikode' },
        { from: 'thrissur', to: 'kochi' },
      ],
      setDraft: (draft) => set({ draft }),
      addRecent: ({ from, to }) =>
        set(({ recent }) => ({
          recent: [
            { from, to },
            ...recent.filter((item) => item.from !== from || item.to !== to),
          ].slice(0, MAX_RECENT),
        })),
      clearRecent: () => set({ recent: [] }),
    }),
    // The draft is not saved: a stored date would soon be in the past.
    { name: 'seatgo-search', partialize: ({ recent }) => ({ recent }) },
  ),
)
