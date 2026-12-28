import { create } from 'zustand'

interface UiState {
  toast: { id: number; message: string } | null
  showToast: (message: string) => void
  hideToast: () => void
}

export const useUiStore = create<UiState>()((set) => ({
  toast: null,
  showToast: (message) => set(({ toast }) => ({ toast: { id: (toast?.id ?? 0) + 1, message } })),
  hideToast: () => set({ toast: null }),
}))
