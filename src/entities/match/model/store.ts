import { create } from 'zustand'
import { db } from '@/shared/db'
import { clone, newId } from '@/shared/lib'
import { t } from '@/shared/texts'
import { showToast } from '@/shared/ui'
import { normalizeMatch } from './normalize'
import { nextNumber, numberMatches } from './rules'
import type { Match } from './types'

interface MatchesState {
  matches: Match[]
  /** False until the saved matches are read from the device. */
  loaded: boolean
}

/** All matches, sorted by number. Every change is saved on the device right away. */
export const useMatchesStore = create<MatchesState>(() => ({ matches: [], loaded: false }))

const onSaveError = () => showToast(t('storageFull'))
const save = (m: Match) => {
  db.matches.put(m).catch(onSaveError)
}
const setMatches = (matches: Match[]) => useMatchesStore.setState({ matches: [...matches].sort((a, b) => a.number - b.number) })

export const getMatches = () => useMatchesStore.getState().matches
export const findMatch = (id: string) => getMatches().find((m) => m.id === id)

/** Read the saved matches from the device (once, when the app starts). */
export async function loadMatches() {
  const rows = await db.matches.toArray()
  const list = numberMatches(rows.map(normalizeMatch))
  // Save the ones that were fixed (for example a repeated number).
  list.forEach((m, i) => {
    if (m !== rows[i]) save(m)
  })
  useMatchesStore.setState({ matches: list, loaded: true })
}

/** A new, empty draft with the next number. */
export function createMatch(): Match {
  const m = normalizeMatch({ number: nextNumber(getMatches()) })
  setMatches([...getMatches(), m])
  save(m)
  return m
}

/** An editable copy (a new draft with the next number; a played match's result is not copied). */
export function duplicateMatch(id: string): Match | null {
  const src = findMatch(id)
  if (!src) return null
  const now = Date.now()
  const copy: Match = {
    ...clone(src),
    id: newId(),
    number: nextNumber(getMatches()),
    status: 'draft',
    lastResult: null,
    log: null,
    createdAt: now,
    updatedAt: now,
  }
  copy.main.forEach((q) => (q.id = newId()))
  copy.backup.forEach((q) => (q.id = newId()))
  setMatches([...getMatches(), copy])
  save(copy)
  return copy
}

export function deleteMatch(id: string) {
  setMatches(getMatches().filter((m) => m.id !== id))
  db.matches.delete(id).catch(onSaveError)
}
