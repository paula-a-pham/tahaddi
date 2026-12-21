import { supabase } from '@/shared/api'

/** A match as saved in the account. */
export interface RemoteMatch {
  id: string
  data: unknown
  /** Only from older versions of the app, which kept a deleted match as an empty row. Deletes now remove the row. */
  deleted: boolean
  updated_at: number
  server_updated_at: string
}

export interface RemoteSettings {
  data: unknown
  updated_at: number
  server_updated_at: string
}

/** What the sync needs from the server (a fake one is used in the tests). */
export interface Remote {
  pushMatches(rows: Pick<RemoteMatch, 'id' | 'data' | 'updated_at'>[]): Promise<void>
  /** Remove these matches from the account (deleted on this device). */
  deleteMatches(ids: string[]): Promise<void>
  /** The ids of every match in the account. */
  listMatchIds(): Promise<string[]>
  pushSettings(row: Pick<RemoteSettings, 'data' | 'updated_at'>): Promise<void>
  /** Everything that changed on the server after `since` (all of it when null). */
  pullMatches(since: string | null): Promise<RemoteMatch[]>
  pullSettings(): Promise<RemoteSettings | null>
}

const check = <T>(res: { data: T; error: { message: string } | null }) => {
  if (res.error) throw new Error(res.error.message)
  return res.data
}

/** The database refuses a match past the account's limit with this message. */
export const isLimitError = (e: unknown) => String((e as { message?: unknown })?.message ?? '').includes('match_limit')

const PAGE = 1000

/**
 * Every row, a page at a time: the server sends at most a set number of rows per request.
 * It stops only at an empty page, so a server that sends fewer rows per page still gives them all.
 */
export async function allPages<T>(page: (from: number, to: number) => PromiseLike<T[]>): Promise<T[]> {
  const all: T[] = []
  for (;;) {
    const rows = await page(all.length, all.length + PAGE - 1)
    if (!rows.length) return all
    all.push(...rows)
  }
}

const inGroups = <T>(list: T[], size: number) => Array.from({ length: Math.ceil(list.length / size) }, (_, i) => list.slice(i * size, (i + 1) * size))

export const supabaseRemote: Remote = {
  async pushMatches(rows) {
    if (!rows.length || !supabase) return
    check(await supabase.from('matches').upsert(rows, { onConflict: 'owner_id,id' }))
  },
  async pushSettings(row) {
    if (!supabase) return
    check(await supabase.from('settings').upsert(row, { onConflict: 'owner_id' }))
  },
  async deleteMatches(ids) {
    if (!supabase) return
    for (const group of inGroups(ids, 100)) check(await supabase.from('matches').delete().in('id', group))
  },
  async listMatchIds() {
    if (!supabase) return []
    const db = supabase
    const rows = await allPages(async (from, to) =>
      check(await db.from('matches').select('id').eq('deleted', false).order('id').range(from, to)) as { id: string }[],
    )
    return rows.map((r) => r.id)
  },
  async pullMatches(since) {
    if (!supabase) return []
    const db = supabase
    return allPages(async (from, to) => {
      let q = db.from('matches').select('id,data,deleted,updated_at,server_updated_at').order('server_updated_at').order('id')
      if (since) q = q.gt('server_updated_at', since)
      return check(await q.range(from, to)) as RemoteMatch[]
    })
  },
  async pullSettings() {
    if (!supabase) return null
    return check(await supabase.from('settings').select('data,updated_at,server_updated_at').maybeSingle()) as RemoteSettings | null
  },
}
