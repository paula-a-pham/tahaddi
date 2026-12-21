import { create } from 'zustand'

export interface ConfirmQuestion {
  /** The question itself, as the popup's title. */
  title: string
  /** A short line under it: what will happen. */
  text: string
  /** The red button's text (for example "حذف"). */
  yes: string
}

interface ConfirmState {
  ask: (ConfirmQuestion & { answer: (yes: boolean) => void }) | null
}

export const useConfirmStore = create<ConfirmState>(() => ({ ask: null }))

/** Ask a yes/no question in the app's own popup (instead of the browser's box). Resolves true only for the red button. */
export function askConfirm(question: ConfirmQuestion): Promise<boolean> {
  return new Promise((resolve) => {
    useConfirmStore.getState().ask?.answer(false) // a question still open counts as "no"
    useConfirmStore.setState({ ask: { ...question, answer: resolve } })
  })
}
