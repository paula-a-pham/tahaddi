import { create } from 'zustand'
import { getCompetition, setCompetition } from '@/entities/competition'
import { getLook, normalizeLook, updateLook } from '@/entities/look'
import { applyRemoteDelete, applyRemoteMatch, findMatch, fixNumbers, getMatches, normalizeMatch } from '@/entities/match'
import { SETTINGS_UPDATED_AT, db } from '@/shared/db'
import type { Remote } from './remote'

/**
 * off: not signed in; syncing: talking to the server; synced: everything is saved in the account;
 * waiting: changes wait for the internet; error: the last try failed (tried again later).
 */
export type SyncStatus = 'off' | 'syncing' | 'synced' | 'waiting' | 'error'

export const useSyncStore = create<{ status: SyncStatus; lastSync: number | null }>(() => ({ status: 'off', lastSync: null }))

const cursorKey = (userId: string) => `syncCursor:${userId}`

/** The settings that belong to the account: the competition name and the look. */
const settingsData = () => ({ competition: getCompetition(), look: getLook() })

async function settingsUpdatedAt(): Promise<number> {
  const row = await db.values.get(SETTINGS_UPDATED_AT)
  return typeof row?.value === 'number' ? row.value : 0
}

/**
 * One sync: upload what changed here, then download what changed elsewhere.
 * For each match, the newest change wins (the server keeps the newest too).
 */
export async function syncOnce(remote: Remote, userId: string): Promise<void> {
  // 1. Upload.
  const changes = await db.changes.toArray()
  const matchRows = changes
    .filter((c) => c.key.startsWith('match:'))
    .map((c) => {
      const id = c.key.slice('match:'.length)
      const m = findMatch(id)
      return m ? { id, data: m, deleted: false, updated_at: m.updatedAt } : { id, data: null, deleted: true, updated_at: c.at }
    })
  await remote.pushMatches(matchRows)
  if (changes.some((c) => c.key === 'settings')) {
    await remote.pushSettings({ data: settingsData(), updated_at: await settingsUpdatedAt() })
  }
  // Only the changes that were uploaded: a change made meanwhile has a newer time and stays.
  await db.transaction('rw', db.changes, async () => {
    for (const c of changes) {
      const now = await db.changes.get(c.key)
      if (now && now.at === c.at) await db.changes.delete(c.key)
    }
  })

  // 2. Download.
  const cursorRow = await db.values.get(cursorKey(userId))
  const since = typeof cursorRow?.value === 'string' ? cursorRow.value : null
  const rows = await remote.pullMatches(since)
  for (const row of rows) {
    const local = findMatch(row.id)
    const waiting = await db.changes.get(`match:${row.id}`)
    if (waiting && waiting.at > row.updated_at) continue // a newer change here waits to be uploaded
    if (row.deleted) {
      if (local && local.updatedAt <= row.updated_at) applyRemoteDelete(row.id)
    } else if (!local || row.updated_at > local.updatedAt) {
      applyRemoteMatch(normalizeMatch(row.data))
    }
  }
  if (rows.length) await db.values.put({ key: cursorKey(userId), value: rows[rows.length - 1].server_updated_at })

  const settings = await remote.pullSettings()
  if (settings && settings.updated_at > (await settingsUpdatedAt())) {
    const data = (settings.data ?? {}) as { competition?: unknown; look?: unknown }
    setCompetition(typeof data.competition === 'string' ? data.competition : '', true)
    updateLook(normalizeLook(data.look), true)
    await db.values.put({ key: SETTINGS_UPDATED_AT, value: settings.updated_at })
  }

  // Two devices may have made "match 5" at the same time: the second gets the next number (uploaded next time).
  fixNumbers()
}

/** Upload everything on this device (signing in for the first time with matches made without an account). */
export async function markAllForUpload() {
  const at = Date.now()
  await db.changes.bulkPut([...getMatches().map((m) => ({ key: `match:${m.id}`, at })), { key: 'settings', at }])
  await db.values.put({ key: SETTINGS_UPDATED_AT, value: at })
}

export const pendingCount = () => db.changes.count()
