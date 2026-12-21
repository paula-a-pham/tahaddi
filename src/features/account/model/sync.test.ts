import { beforeEach, describe, expect, it } from 'vitest'
import { getCompetition, setCompetition, useCompetitionStore } from '@/entities/competition'
import { DEFAULT_LOOK, getLook, useLookStore } from '@/entities/look'
import { createMatch, deleteMatch, findMatch, getMatches, normalizeMatch, updateMatch, useMatchesStore, createQuestion } from '@/entities/match'
import { SETTINGS_UPDATED_AT, db } from '@/shared/db'
import { allPages, type Remote, type RemoteMatch, type RemoteSettings } from './remote'
import { markAllForUpload, syncOnce } from './sync'

/** An in-memory server that keeps the newest change, like the real one. */
function fakeServer(limit = 25) {
  let clock = 0
  const stamp = () => new Date(Date.UTC(2026, 0, 1, 0, 0, clock++)).toISOString()
  const matches = new Map<string, RemoteMatch>()
  let settings: RemoteSettings | null = null
  const remote: Remote = {
    async pushMatches(rows) {
      // Like the database: a match past the limit is refused, and the whole upload with it.
      const added = rows.filter((r) => !matches.has(r.id)).length
      if (added && matches.size + added > limit) throw new Error('match_limit: An account holds up to 25 matches.')
      for (const r of rows) {
        const old = matches.get(r.id)
        if (old && r.updated_at < old.updated_at) continue
        matches.set(r.id, { ...structuredClone(r), deleted: false, server_updated_at: stamp() })
      }
    },
    async deleteMatches(ids) {
      ids.forEach((id) => matches.delete(id))
    },
    async listMatchIds() {
      return [...matches.values()].filter((m) => !m.deleted).map((m) => m.id)
    },
    async pushSettings(row) {
      if (settings && row.updated_at < settings.updated_at) return
      settings = { ...structuredClone(row), server_updated_at: stamp() }
    },
    async pullMatches(since) {
      return [...matches.values()].filter((m) => !since || m.server_updated_at > since).sort((a, b) => a.server_updated_at.localeCompare(b.server_updated_at))
    },
    async pullSettings() {
      return settings
    },
  }
  return { remote, matches, getSettings: () => settings, setSettings: (s: RemoteSettings) => (settings = s), stamp }
}

const flush = () => new Promise((r) => setTimeout(r, 30))
const essay = () => ({ ...createQuestion('essay'), text: 'س' })

beforeEach(async () => {
  await Promise.all([db.matches.clear(), db.values.clear(), db.changes.clear()])
  useMatchesStore.setState({ matches: [], loaded: true })
  useCompetitionStore.setState({ name: '' })
  useLookStore.setState({ look: DEFAULT_LOOK })
})

describe('sync', () => {
  it('uploads the changes made here, then has nothing left to upload', async () => {
    const server = fakeServer()
    const m = createMatch()!
    updateMatch(m.id, (x) => x.main.push(essay()))
    await new Promise((r) => setTimeout(r, 350)) // the editor saves a moment later
    await flush()
    await syncOnce(server.remote, 'u1')
    expect(server.matches.get(m.id)).toMatchObject({ deleted: false })
    expect((server.matches.get(m.id)!.data as { main: unknown[] }).main).toHaveLength(1)
    expect(await db.changes.count()).toBe(0)
  })

  it('downloads a match made on another device', async () => {
    const server = fakeServer()
    const other = normalizeMatch({ id: 'x', number: 1, status: 'ready', updatedAt: 100 })
    await server.remote.pushMatches([{ id: 'x', data: other, updated_at: 100 }])
    await syncOnce(server.remote, 'u1')
    expect(findMatch('x')).toMatchObject({ number: 1, status: 'ready' })
    expect(await db.changes.count()).toBe(0) // what came from the account isn't uploaded again
  })

  it('keeps the newest version of a match', async () => {
    const server = fakeServer()
    const m = createMatch()!
    await flush()
    await syncOnce(server.remote, 'u1')
    // Another device changes it later.
    const newer = { ...findMatch(m.id)!, teamCount: 4, updatedAt: findMatch(m.id)!.updatedAt + 1000 }
    await server.remote.pushMatches([{ id: m.id, data: newer, updated_at: newer.updatedAt }])
    await syncOnce(server.remote, 'u1')
    expect(findMatch(m.id)!.teamCount).toBe(4)
    // An older change from a device that was offline doesn't win.
    await server.remote.pushMatches([{ id: m.id, data: { ...newer, teamCount: 3 }, updated_at: 1 }])
    expect((server.matches.get(m.id)!.data as { teamCount: number }).teamCount).toBe(4)
  })

  it('deletes a match deleted on another device, and removes a match deleted here from the account', async () => {
    const server = fakeServer()
    const a = createMatch()!
    const b = createMatch()!
    await flush()
    await syncOnce(server.remote, 'u1')
    await server.remote.deleteMatches([a.id]) // another device deleted it
    deleteMatch(b.id)
    await flush()
    await syncOnce(server.remote, 'u1')
    expect(getMatches()).toEqual([])
    expect(server.matches.size).toBe(0) // no record kept
  })

  it('still understands a delete from an older version of the app (an empty row)', async () => {
    const server = fakeServer()
    const a = createMatch()!
    await flush()
    await syncOnce(server.remote, 'u1')
    server.matches.set(a.id, { id: a.id, data: null, deleted: true, updated_at: Date.now() + 1000, server_updated_at: server.stamp() })
    await syncOnce(server.remote, 'u1')
    expect(getMatches()).toEqual([])
  })

  it('never deletes from the account a match that is only missing here', async () => {
    const server = fakeServer()
    const a = createMatch()!
    await flush()
    await syncOnce(server.remote, 'u1')
    // Gone from this device without the organizer deleting it, with a change waiting.
    await db.matches.delete(a.id)
    await db.changes.put({ key: `match:${a.id}`, at: Date.now() })
    await syncOnce(server.remote, 'u1')
    expect(server.matches.get(a.id)).toMatchObject({ deleted: false, data: { id: a.id } })
  })

  it('never deletes here a match the account never had: it uploads it', async () => {
    const server = fakeServer()
    const m = normalizeMatch({ number: 1 })
    await db.matches.put(m) // on the device, but its change was lost
    await syncOnce(server.remote, 'u1')
    expect(await db.matches.get(m.id)).toBeTruthy()
    await syncOnce(server.remote, 'u1')
    expect(server.matches.get(m.id)).toMatchObject({ data: { id: m.id } })
  })

  it('keeps a match changed here that another device deleted (the change uploads it again)', async () => {
    const server = fakeServer()
    const a = createMatch()!
    await flush()
    await syncOnce(server.remote, 'u1')
    await server.remote.deleteMatches([a.id])
    updateMatch(a.id, (x) => x.main.push(essay()))
    await new Promise((r) => setTimeout(r, 350))
    await flush()
    await syncOnce(server.remote, 'u1')
    expect(findMatch(a.id)).toBeTruthy()
    expect(server.matches.get(a.id)).toBeTruthy()
  })

  it('syncs the competition name and look, newest wins', async () => {
    const server = fakeServer()
    setCompetition('دوري 2026')
    await flush()
    await syncOnce(server.remote, 'u1')
    expect(server.getSettings()!.data).toMatchObject({ competition: 'دوري 2026' })
    server.setSettings({ data: { competition: 'دوري 2027', look: { theme: 'christmas', appName: '', logo: null } }, updated_at: Date.now() + 5000, server_updated_at: server.stamp() })
    await syncOnce(server.remote, 'u1')
    expect(getCompetition()).toBe('دوري 2027')
    expect(getLook().theme).toBe('christmas')
    expect(await db.changes.count()).toBe(0)
  })

  it('gives a repeated number (two devices made "match 1") the next one', async () => {
    const server = fakeServer()
    createMatch()! // match 1 here
    await flush()
    const other = normalizeMatch({ id: 'y', number: 1, updatedAt: 5 })
    await server.remote.pushMatches([{ id: 'y', data: other, updated_at: 5 }])
    await syncOnce(server.remote, 'u1')
    expect(getMatches().map((m) => m.number).sort()).toEqual([1, 2])
    await flush()
    expect(await db.changes.count()).toBe(1) // the renumbered one goes up next time
  })

  // Another tab of the app saved these: they are in the device's storage, but not in this tab's memory.
  it('uploads a match another tab saved, not a delete', async () => {
    const server = fakeServer()
    const m = normalizeMatch({ number: 1 })
    await db.matches.put(m)
    await db.changes.put({ key: `match:${m.id}`, at: m.updatedAt })
    await syncOnce(server.remote, 'u1')
    expect(server.matches.get(m.id)).toMatchObject({ deleted: false, data: { id: m.id } })
    expect(await db.matches.get(m.id)).toBeTruthy()
  })

  it('uploads the settings another tab saved', async () => {
    const server = fakeServer()
    await db.values.bulkPut([
      { key: 'competition', value: 'دوري الأبطال' },
      { key: SETTINGS_UPDATED_AT, value: 5 },
    ])
    await db.changes.put({ key: 'settings', at: 5 })
    await syncOnce(server.remote, 'u1')
    expect(server.getSettings()?.data).toMatchObject({ competition: 'دوري الأبطال' })
  })

  it('when the account is full: changes to its matches still go up; new ones wait, and say so', async () => {
    const server = fakeServer(2)
    const a = createMatch()!
    createMatch()
    await flush()
    expect(await syncOnce(server.remote, 'u1')).toEqual({ full: false })
    const c = createMatch()! // a third match: no room in the account
    updateMatch(a.id, (x) => (x.teamCount = 4))
    await new Promise((r) => setTimeout(r, 350))
    await flush()
    expect(await syncOnce(server.remote, 'u1')).toEqual({ full: true })
    expect((server.matches.get(a.id)!.data as { teamCount: number }).teamCount).toBe(4)
    expect(server.matches.has(c.id)).toBe(false)
    expect(await db.changes.get(`match:${c.id}`)).toBeTruthy() // waits here
    expect(findMatch(c.id)).toBeTruthy()

    // Deleting one makes room: the waiting match goes up with the same sync.
    deleteMatch(a.id)
    await flush()
    expect(await syncOnce(server.remote, 'u1')).toEqual({ full: false })
    expect(server.matches.has(c.id)).toBe(true)
    expect(await db.changes.count()).toBe(0)
  })

  it('reads every page of a long list', async () => {
    const rows = Array.from({ length: 2500 }, (_, i) => i)
    let asked = 0
    const all = await allPages(async (from, to) => (asked++, rows.slice(from, to + 1)))
    expect(all).toHaveLength(2500)
    expect(asked).toBe(4) // three full pages, then an empty one
    // A server that sends fewer rows than asked still gives them all.
    expect(await allPages(async (from) => rows.slice(from, from + 300))).toHaveLength(2500)
  })

  it('can mark everything on the device for upload (signing in with matches made without an account)', async () => {
    createMatch()!
    createMatch()!
    await flush()
    await db.changes.clear()
    await markAllForUpload()
    expect((await db.changes.toArray()).map((c) => c.key).sort()).toEqual([...getMatches().map((m) => `match:${m.id}`), 'settings'].sort())
  })
})
