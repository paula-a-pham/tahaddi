import { create } from 'zustand'

interface ToastState {
  message: string
  shown: boolean
}

export const useToastStore = create<ToastState>(() => ({ message: '', shown: false }))

let hideTimer: ReturnType<typeof setTimeout> | undefined

/** Show a short message at the bottom of the screen for a few seconds. */
export function showToast(message: string) {
  useToastStore.setState({ message, shown: true })
  clearTimeout(hideTimer)
  hideTimer = setTimeout(() => useToastStore.setState({ shown: false }), 3200)
}
