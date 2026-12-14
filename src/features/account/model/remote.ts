import { supabase } from '@/shared/api'

/** A match as saved in the account. */
export interface RemoteMatch {
  id: string
  data: unknown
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
  pushMatches(rows: Pick<RemoteMatch, 'id' | 'data' | 'deleted' | 'updated_at'>[]): Promise<void>
  pushSettings(row: Pick<RemoteSettings, 'data' | 'updated_at'>): Promise<void>
  /** Everything that changed on the server after `since` (all of it when null). */
  pullMatches(since: string | null): Promise<RemoteMatch[]>
  pullSettings(): Promise<RemoteSettings | null>
}

const check = <T>(res: { data: T; error: { message: string } | null }) => {
  if (res.error) throw new Error(res.error.message)
  return res.data
}

export const supabaseRemote: Remote = {
  async pushMatches(rows) {
    if (!rows.length || !supabase) return
    check(await supabase.from('matches').upsert(rows, { onConflict: 'owner_id,id' }))
  },
  async pushSettings(row) {
    if (!supabase) return
    check(await supabase.from('settings').upsert(row, { onConflict: 'owner_id' }))
  },
  async pullMatches(since) {
    if (!supabase) return []
    let q = supabase.from('matches').select('id,data,deleted,updated_at,server_updated_at').order('server_updated_at')
    if (since) q = q.gt('server_updated_at', since)
    return check(await q) as RemoteMatch[]
  },
  async pullSettings() {
    if (!supabase) return null
    return check(await supabase.from('settings').select('data,updated_at,server_updated_at').maybeSingle()) as RemoteSettings | null
  },
}
