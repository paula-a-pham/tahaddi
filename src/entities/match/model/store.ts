import { create } from 'zustand'
import { db, markChanged, markDeleted, onOtherTabs, tellOtherTabs } from '@/shared/db'
import { clone, newId } from '@/shared/lib'
import { t } from '@/shared/texts'
import { showToast } from '@/shared/ui'
import { normalizeMatch } from './normalize'
import { DEFAULT_HELPS, DEFAULT_SETTINGS, MIN_TEAMS } from './constants'
import { isPlayed, nextNumber, numberMatches } from './rules'
import type { LogEntry, Match, MatchResult, MatchSettings } from './types'
import { canSave } from './validation'

interface MatchesState {
  matches: Match[]
  /** False until the saved matches are read from the device. */
  loaded: boolean
  /** The most matches allowed (signed in: the account's limit), or null for no limit. */
  limit: number | null
}

/** All matches, sorted by number. Every change is saved on the device right away. */
export const useMatchesStore = create<MatchesState>(() => ({ matches: [], loaded: false, limit: null }))

export function setMatchLimit(limit: number | null) {
  useMatchesStore.setState({ limit })
}

/** How many more matches fit. */
export function roomForMatches() {
  const { limit, matches } = useMatchesStore.getState()
  return limit === null ? Infinity : Math.max(0, limit - matches.length)
}

const sayFull = () => showToast(t('limitFull', { max: useMatchesStore.getState().limit ?? 0 }))

const onSaveError = () => showToast(t('storageFull'))
const told = (id: string) => () => tellOtherTabs({ kind: 'match', id })
const save = (m: Match) => {
  db.matches.put(m).then(told(m.id), onSaveError)
  markChanged(`match:${m.id}`)
}

/* Typing saves often: wait a moment and save the latest version once. */
const pending = new Map<string, ReturnType<typeof setTimeout>>()
const saveSoon = (id: string) => {
  clearTimeout(pending.get(id))
  pending.set(
    id,
    setTimeout(() => {
      pending.delete(id)
      const m = findMatch(id)
      if (m) save(m)
    }, 300),
  )
}

/** Save every change that is still waiting (for example when the page closes). */
export function flushSaves() {
  for (const [id, timer] of pending) {
    clearTimeout(timer)
    const m = findMatch(id)
    if (m) save(m)
  }
  pending.clear()
}
const setMatches = (matches: Match[]) => useMatchesStore.setState({ matches: [...matches].sort((a, b) => a.number - b.number) })

export const getMatches = () => useMatchesStore.getState().matches
export const findMatch = (id: string) => getMatches().find((m) => m.id === id)

/** Read the saved matches from the device (once, when the app starts). */
export async function loadMatches() {
  const rows = await db.matches.toArray()
  const all = numberMatches(rows.map(normalizeMatch))
  // A new match left empty (for example the page closed while it was open) isn't kept.
  const list = all.filter((m) => {
    if (!isEmptyDraft(m)) return true
    db.matches.delete(m.id).then(told(m.id), onSaveError)
    return false
  })
  // Save the ones that were fixed (for example a repeated number).
  list.forEach((m) => {
    if (rows.find((r) => r.id === m.id && (r as Match).number !== m.number)) save(m)
  })
  useMatchesStore.setState({ matches: list, loaded: true })
}

/** A new, empty draft with the next number (none when the account is full: it says so). */
export function createMatch(): Match | null {
  if (roomForMatches() < 1) {
    sayFull()
    return null
  }
  const m = normalizeMatch({ number: nextNumber(getMatches()) })
  setMatches([...getMatches(), m])
  save(m)
  return m
}

/** An editable copy: a new draft with its own ids (a played match's result is not copied). */
function copyOf(src: Match, number: number): Match {
  const now = Date.now()
  const copy: Match = {
    ...clone(src),
    id: newId(),
    number,
    status: 'draft',
    lastResult: null,
    log: null,
    createdAt: now,
    updatedAt: now,
  }
  copy.main.forEach((q) => (q.id = newId()))
  copy.backup.forEach((q) => (q.id = newId()))
  return copy
}

/** An editable copy with the next number (none when the account is full: it says so). */
export function duplicateMatch(id: string): Match | null {
  const src = findMatch(id)
  if (!src) return null
  if (roomForMatches() < 1) {
    sayFull()
    return null
  }
  const copy = copyOf(src, nextNumber(getMatches()))
  setMatches([...getMatches(), copy])
  save(copy)
  return copy
}

/** Copies of several matches, in their order. All or none: when they don't fit in the account, it says so and returns false. */
export function duplicateMatches(ids: readonly string[]): boolean {
  const sources = getMatches().filter((m) => ids.includes(m.id))
  const room = roomForMatches()
  if (sources.length > room) {
    showToast(t('limitMany', { max: useMatchesStore.getState().limit ?? 0, room }))
    return false
  }
  const all = [...getMatches()]
  const copies = sources.map((src) => {
    const copy = copyOf(src, nextNumber(all))
    all.push(copy)
    return copy
  })
  setMatches(all)
  copies.forEach(save)
  return true
}

export function deleteMatch(id: string) {
  deleteMatches([id])
}

/** Delete several matches at once (from the account too, at the next sync). */
export function deleteMatches(ids: readonly string[]) {
  const gone = new Set(ids)
  for (const id of gone) {
    clearTimeout(pending.get(id))
    pending.delete(id)
  }
  setMatches(getMatches().filter((m) => !gone.has(m.id)))
  for (const id of gone) {
    db.matches.delete(id).then(told(id), onSaveError)
    markDeleted(`match:${id}`)
  }
}

/** Change a match. Any change to a saved match turns it back into a draft until it's saved again. */
export function updateMatch(id: string, change: (draft: Match) => void) {
  const m = findMatch(id)
  if (!m || isPlayed(m)) return
  const next = clone(m)
  change(next)
  next.status = 'draft'
  next.updatedAt = Date.now()
  setMatches(getMatches().map((x) => (x.id === id ? next : x)))
  saveSoon(id)
}

/** Save the match as ready to play (only when nothing is missing). */
export function markReady(id: string): boolean {
  const m = findMatch(id)
  if (!m || isPlayed(m) || !canSave(m)) return false
  const next = { ...m, status: 'ready' as const, updatedAt: Date.now() }
  setMatches(getMatches().map((x) => (x.id === id ? next : x)))
  clearTimeout(pending.get(id))
  pending.delete(id)
  save(next)
  return true
}

/** A new match the organizer opened but wrote nothing in (no questions, default settings, never played). */
export const isEmptyDraft = (m: Match) =>
  m.status === 'draft' &&
  !m.main.length &&
  !m.backup.length &&
  !m.lastResult &&
  m.teamCount === MIN_TEAMS &&
  m.helps.join() === DEFAULT_HELPS.join() &&
  (Object.keys(DEFAULT_SETTINGS) as (keyof MatchSettings)[]).every((k) => m.settings[k] === DEFAULT_SETTINGS[k])

/** Delete this match if it's still empty (the organizer left a new match without writing anything). */
export function dropIfEmpty(id: string) {
  const m = findMatch(id)
  if (m && isEmptyDraft(m)) deleteMatch(id)
}

/** Record how a played match ended. From now on the match is locked. */
export function recordResult(id: string, result: MatchResult, log: LogEntry[]) {
  const m = findMatch(id)
  if (!m) return
  const next: Match = { ...m, lastResult: result, log: clone(log), status: 'ready', updatedAt: Date.now() }
  setMatches(getMatches().map((x) => (x.id === id ? next : x)))
  clearTimeout(pending.get(id))
  pending.delete(id)
  save(next)
}

/**
 * Add matches from a file. For a match that is already in the app (same id), the organizer chooses:
 * replace it (its number stays), or add the file's copy as a new match (new id). A new match keeps its number if free,
 * else gets the next one.
 */
export function importMatches(list: Match[], replaceIds: ReadonlySet<string> = new Set()): boolean {
  const added = list.filter((m) => !(replaceIds.has(m.id) && findMatch(m.id))).length
  const room = roomForMatches()
  if (added > room) {
    showToast(t('limitMany', { max: useMatchesStore.getState().limit ?? 0, room }))
    return false
  }
  const all = [...getMatches()]
  const changed: Match[] = []
  for (const m of list) {
    const at = all.findIndex((x) => x.id === m.id)
    if (at !== -1 && replaceIds.has(m.id)) {
      all[at] = { ...m, number: all[at].number }
      changed.push(all[at])
      continue
    }
    const copy = at !== -1 ? { ...m, id: newId() } : m
    const number = !copy.number || all.some((x) => x.number === copy.number) ? nextNumber(all) : copy.number
    const next = { ...copy, number }
    all.push(next)
    changed.push(next)
  }
  setMatches(all)
  changed.forEach(save)
  return true
}

/* ---------- for the account sync: apply what came from the account, without marking it as a change to upload ---------- */

/** Put a match from the account on this device. */
export function applyRemoteMatch(m: Match) {
  const others = getMatches().filter((x) => x.id !== m.id)
  setMatches([...others, m])
  db.matches.put(m).then(told(m.id), onSaveError)
}

/** A match deleted on another device: delete it here too. */
export function applyRemoteDelete(id: string) {
  setMatches(getMatches().filter((m) => m.id !== id))
  db.matches.delete(id).then(told(id), onSaveError)
}

/** Give repeated numbers (two devices made a match at the same time) the next free number. */
export function fixNumbers() {
  const before = getMatches()
  const fixed = numberMatches(before)
  const changed = fixed.filter((m) => !before.includes(m))
  if (!changed.length) return
  setMatches(fixed)
  changed.forEach((m) => save({ ...m, updatedAt: Date.now() }))
}

/* ---------- other tabs of the app on this device ---------- */

const stopSaving = (id: string) => {
  clearTimeout(pending.get(id))
  pending.delete(id)
}

/** Read one match again from the storage (another tab changed or deleted it). */
async function reloadMatch(id: string) {
  const row = await db.matches.get(id)
  const here = findMatch(id)
  const others = getMatches().filter((m) => m.id !== id)
  if (!row) {
    if (!here) return
    stopSaving(id)
    return setMatches(others)
  }
  const m = normalizeMatch(row)
  if (here && here.updatedAt > m.updatedAt) return // a newer change made here is still being saved
  stopSaving(id)
  setMatches([...others, m])
}

/** Read every match again from the storage. */
async function reloadMatches() {
  const rows = await db.matches.toArray()
  for (const id of [...pending.keys()]) stopSaving(id)
  setMatches(rows.map(normalizeMatch))
}

/** Another tab changed a match: show the change here too. */
export function followMatchesInOtherTabs() {
  onOtherTabs((news) => {
    if (news.kind === 'match') void reloadMatch(news.id)
    if (news.kind === 'all') void reloadMatches()
  })
}

/** Remove these matches from this device only (not marked as deleted: the account keeps its own copy, if any). */
export async function dropMatches(ids: string[]) {
  ids.forEach(stopSaving)
  setMatches(getMatches().filter((m) => !ids.includes(m.id)))
  await db.matches.bulkDelete(ids)
  ids.forEach((id) => tellOtherTabs({ kind: 'match', id }))
}

/** Remove every match from this device (signing out). */
export async function clearMatches() {
  for (const timer of pending.values()) clearTimeout(timer)
  pending.clear()
  useMatchesStore.setState({ matches: [] })
  await db.matches.clear()
}
