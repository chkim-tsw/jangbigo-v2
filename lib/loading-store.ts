import { create } from "zustand"

interface LoadingState {
  isLoading: boolean
  setLoading: (loading: boolean) => void
  showLoading: () => void
  hideLoading: () => void
}

export const useLoadingStore = create<LoadingState>((set) => ({
  isLoading: false,
  setLoading: (loading: boolean) => set({ isLoading: loading }),
  showLoading: () => set({ isLoading: true }),
  hideLoading: () => set({ isLoading: false }),
}))

// 로딩을 보여주고 일정 시간 후 자동으로 숨기는 유틸리티 함수
export const showLoadingFor = (duration: number = 300) => {
  useLoadingStore.getState().showLoading()
  setTimeout(() => {
    useLoadingStore.getState().hideLoading()
  }, duration)
}
