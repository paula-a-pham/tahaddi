import { create } from 'zustand'
import { readSavedCompetition, setCompetition } from '@/entities/competition'
import { normalizeLook, readSavedLook, updateLook } from '@/entities/look'
import { applyRemoteDelete, applyRemoteMatch, fixNumbers, normalizeMatch, type Match } from '@/entities/match'
import { SETTINGS_UPDATED_AT, db, markChanged } from '@/shared/db'
import { isLimitError, type Remote } from './remote'

/**
 * off: not signed in; syncing: talking to the server; synced: everything is saved in the account;
 * waiting: changes wait for the internet; error: the last try failed (tried again later);
 * full: the account holds as many matches as it can, so new ones wait on this device.
 */
export type SyncStatus = 'off' | 'syncing' | 'synced' | 'waiting' | 'error' | 'full'

export const useSyncStore = create<{ status: SyncStatus; lastSync: number | null }>(() => ({ status: 'off', lastSync: null }))

const cursorKey = (userId: string) => `syncCursor:${userId}`
/** The matches the account had at the last sync. */
const knownKey = (userId: string) => `accountIds:${userId}`
/** What the sync keeps on the device for each account (removed on sign-out). */
export const SYNC_KEY_PREFIXES = ['syncCursor:', 'accountIds:']

/**
 * Everything is read from the device's storage, not from this tab's memory: another tab of the app may have changed it.
 */

/** The settings that belong to the account: the competition name and the look. */
const settingsData = async () => ({ competition: await readSavedCompetition(), look: await readSavedLook() })

/** A match as saved on this device (none: it was deleted). */
async function savedMatch(id: string): Promise<Match | undefined> {
  const row = await db.matches.get(id)
  return row && normalizeMatch(row)
}

async function knownIds(userId: string): Promise<Set<string>> {
  const row = await db.values.get(knownKey(userId))
  return new Set(Array.isArray(row?.value) ? (row.value as string[]) : [])
}

type MatchRow = { id: string; data: Match; updated_at: number }

/** Upload matches the account may not have yet. When the account is full, the rest wait on this device (returned). */
async function pushNew(remote: Remote, rows: MatchRow[]): Promise<Set<string>> {
  const left = new Set<string>()
  try {
    await remote.pushMatches(rows)
    return left
  } catch (e) {
    if (!isLimitError(e)) throw e
  }
  for (const r of rows) {
    if (left.size) {
      left.add(r.id)
      continue
    }
    try {
      await remote.pushMatches([r])
    } catch (e) {
      if (!isLimitError(e)) throw e
      left.add(r.id)
    }
  }
  return left
}

async function settingsUpdatedAt(): Promise<number> {
  const row = await db.values.get(SETTINGS_UPDATED_AT)
  return typeof row?.value === 'number' ? row.value : 0
}

/**
 * One sync: upload what changed here, then download what changed elsewhere.
 * For each match, the newest change wins (the server keeps the newest too).
 * Safety: a match is deleted from the account only when the organizer deleted it here, and deleted here only when
 * the account had it and no longer does. When unsure, the match is kept and uploaded.
 */
export async function syncOnce(remote: Remote, userId: string): Promise<{ full: boolean }> {
  // 1. Upload.
  const changes = await db.changes.toArray()
  const matchRows: MatchRow[] = []
  const deletedHere: string[] = []
  for (const c of changes.filter((c) => c.key.startsWith('match:'))) {
    const id = c.key.slice('match:'.length)
    const m = await savedMatch(id)
    if (m) matchRows.push({ id, data: m, updated_at: m.updatedAt })
    else if (c.deleted) deletedHere.push(id)
    // Missing here but not deleted by the organizer: nothing to upload, and never a delete.
  }
  // Deletes first (they make room in the account), then the matches the account has, then new ones.
  await remote.deleteMatches(deletedHere)
  const known = await knownIds(userId)
  await remote.pushMatches(matchRows.filter((r) => known.has(r.id)))
  const waiting = await pushNew(
    remote,
    matchRows.filter((r) => !known.has(r.id)),
  )
  if (changes.some((c) => c.key === 'settings')) {
    await remote.pushSettings({ data: await settingsData(), updated_at: await settingsUpdatedAt() })
  }
  // Only the changes that were uploaded: a change made meanwhile has a newer time and stays.
  await db.transaction('rw', db.changes, async () => {
    for (const c of changes) {
      const now = await db.changes.get(c.key)
      if (now && now.at === c.at && !waiting.has(c.key.slice('match:'.length))) await db.changes.delete(c.key)
    }
  })

  // 2. Download.
  const cursorRow = await db.values.get(cursorKey(userId))
  const since = typeof cursorRow?.value === 'string' ? cursorRow.value : null
  const rows = await remote.pullMatches(since)
  for (const row of rows) {
    const local = await savedMatch(row.id)
    const waiting = await db.changes.get(`match:${row.id}`)
    if (waiting && waiting.at > row.updated_at) continue // a newer change here waits to be uploaded
    if (row.deleted) {
      if (local && local.updatedAt <= row.updated_at) applyRemoteDelete(row.id)
    } else if (!local || row.updated_at > local.updatedAt) {
      applyRemoteMatch(normalizeMatch(row.data))
    }
  }
  if (rows.length) await db.values.put({ key: cursorKey(userId), value: rows[rows.length - 1].server_updated_at })

  // 3. Matches deleted on another device are gone from the account: delete them here too.
  const inAccount = new Set(await remote.listMatchIds())
  for (const id of await db.matches.toCollection().primaryKeys()) {
    if (inAccount.has(id) || (await db.changes.get(`match:${id}`))) continue
    if (known.has(id)) applyRemoteDelete(id) // the account had it: another device deleted it
    else markChanged(`match:${id}`) // it never reached the account: upload it
  }
  await db.values.put({ key: knownKey(userId), value: [...inAccount] })

  const settings = await remote.pullSettings()
  if (settings && settings.updated_at > (await settingsUpdatedAt())) {
    const data = (settings.data ?? {}) as { competition?: unknown; look?: unknown }
    setCompetition(typeof data.competition === 'string' ? data.competition : '', true)
    updateLook(normalizeLook(data.look), true)
    await db.values.put({ key: SETTINGS_UPDATED_AT, value: settings.updated_at })
  }

  // Two devices may have made "match 5" at the same time: the second gets the next number (uploaded next time).
  fixNumbers()
  return { full: waiting.size > 0 }
}

/** Upload everything on this device (signing in for the first time with matches made without an account). */
export async function markAllForUpload() {
  const at = Date.now()
  const ids = await db.matches.toCollection().primaryKeys()
  await db.changes.bulkPut([...ids.map((id) => ({ key: `match:${id}`, at })), { key: 'settings', at }])
  await db.values.put({ key: SETTINGS_UPDATED_AT, value: at })
}

export const pendingCount = () => db.changes.count()
