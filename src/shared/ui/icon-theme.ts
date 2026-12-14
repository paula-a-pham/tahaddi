import { create } from 'zustand'

/** The Christmas theme shows a tree wherever the trophy would be. */
export const useTrophyStore = create<{ trophy: 'trophy' | 'tree' }>(() => ({ trophy: 'trophy' }))
export const setTrophyIcon = (trophy: 'trophy' | 'tree') => useTrophyStore.setState({ trophy })
