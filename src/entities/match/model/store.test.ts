import { waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { db } from '@/shared/db'
import { createQuestion, normalizeMatch } from './normalize'
import type { Match } from './types'
import { createMatch, deleteMatch, deleteMatches, followMatchesInOtherTabs, dropIfEmpty, duplicateMatch, duplicateMatches, findMatch, getMatches, importMatches, loadMatches, markReady, updateMatch, useMatchesStore } from './store'

const flush = () => new Promise((r) => setTimeout(r, 20))

beforeEach(async () => {
  await db.matches.clear()
  useMatchesStore.setState({ matches: [], loaded: false })
})

describe('matches store', () => {
  it('creates numbered drafts and saves them on the device', async () => {
    createMatch()!
    createMatch()!
    expect(getMatches().map((m) => m.number)).toEqual([1, 2])
    await flush()
    expect(await db.matches.count()).toBe(2)
  })

  it('loads the saved matches, sorted and numbered', async () => {
    await db.matches.bulkPut([
      { id: 'b', number: 5, createdAt: 2, status: 'ready' },
      { id: 'a', number: 5, createdAt: 1, status: 'ready' },
      { id: 'empty', number: 9, createdAt: 3 },
    ] as never)
    await loadMatches()
    expect(useMatchesStore.getState().loaded).toBe(true)
    // the empty new match is not kept
    expect(getMatches().map((m) => [m.id, m.number])).toEqual([
      ['a', 5],
      ['b', 1],
    ])
  })

  it('copies a match as a new draft with new ids and no result', () => {
    const m = createMatch()!
    useMatchesStore.setState({
      matches: [{ ...m, status: 'ready', main: [{ id: 'q', type: 'tf', text: 'س', choices: [], answer: 0, model: '', correction: '' }], lastResult: { teams: ['a', 'b'], scores: [1, 0], winner: 0, at: 1 } }],
    })
    const copy = duplicateMatch(m.id)!
    expect(copy).toMatchObject({ number: 2, status: 'draft', lastResult: null, log: null })
    expect(copy.id).not.toBe(m.id)
    expect(copy.main[0].id).not.toBe('q')
    expect(copy.main[0].text).toBe('س')
  })

  it('deletes a match from the list and the device', async () => {
    const m = createMatch()!
    await flush()
    deleteMatch(m.id)
    expect(getMatches()).toEqual([])
    await flush()
    expect(await db.matches.count()).toBe(0)
  })

  it('deletes several matches at once, and marks each one for the account', async () => {
    const [a, b, c] = [createMatch()!, createMatch()!, createMatch()!]
    await flush()
    deleteMatches([a.id, c.id])
    expect(getMatches().map((m) => m.id)).toEqual([b.id])
    await flush()
    expect(await db.matches.toCollection().primaryKeys()).toEqual([b.id])
    const marks = await db.changes.bulkGet([`match:${a.id}`, `match:${c.id}`])
    expect(marks.map((x) => x?.deleted)).toEqual([true, true])
  })

  it('copies several matches at once, each as a new numbered draft', async () => {
    const a = createMatch()!
    const b = createMatch()!
    expect(duplicateMatches([b.id, a.id])).toBe(true)
    expect(getMatches().map((m) => m.number)).toEqual([1, 2, 3, 4])
    const copies = getMatches().slice(2)
    expect(copies.every((m) => m.status === 'draft' && m.id !== a.id && m.id !== b.id)).toBe(true)
    await flush()
    expect(await db.matches.count()).toBe(4)
  })
})

describe('editing a match', () => {
  const fillReady = (id: string) =>
    updateMatch(id, (m) => {
      for (let i = 0; i < 2; i++) m.main.push({ ...createQuestion('tf'), text: 'س', answer: 0 })
      for (let i = 0; i < 4; i++) m.backup.push({ ...createQuestion('tf'), text: 'ب', answer: 1 })
    })

  it('saves a match as ready only when nothing is missing', () => {
    const m = createMatch()!
    expect(markReady(m.id)).toBe(false)
    fillReady(m.id)
    expect(markReady(m.id)).toBe(true)
    expect(findMatch(m.id)!.status).toBe('ready')
  })

  it('turns a ready match back into a draft when it changes', () => {
    const m = createMatch()!
    fillReady(m.id)
    markReady(m.id)
    updateMatch(m.id, (x) => (x.main[0].text = 'جديد'))
    expect(findMatch(m.id)).toMatchObject({ status: 'draft' })
    expect(findMatch(m.id)!.main[0].text).toBe('جديد')
  })

  it('never changes a played match', () => {
    const m = createMatch()!
    useMatchesStore.setState({ matches: [{ ...m, lastResult: { teams: ['a', 'b'], scores: [0, 0], winner: 'draw', at: 1 } }] })
    updateMatch(m.id, (x) => (x.teamCount = 4))
    expect(findMatch(m.id)!.teamCount).toBe(2)
  })

  it('deletes a new match left empty, and keeps one with questions', () => {
    const empty = createMatch()!
    const used = createMatch()!
    updateMatch(used.id, (x) => x.main.push(createQuestion('essay')))
    dropIfEmpty(empty.id)
    dropIfEmpty(used.id)
    expect(getMatches().map((x) => x.id)).toEqual([used.id])
  })
})

describe('importing matches', () => {
  it('adds a match already here as a copy unless the organizer chose to replace it', async () => {
    const { importMatches } = await import('./store')
    const { normalizeMatch } = await import('./normalize')
    const a = createMatch()!
    updateMatch(a.id, (m) => m.main.push(createQuestion('essay')))
    importMatches([normalizeMatch({ id: a.id, number: 1, teamCount: 4 }), normalizeMatch({ id: 'new', number: 1 })])
    const list = getMatches()
    expect(list).toHaveLength(3)
    expect(list[0]).toMatchObject({ id: a.id, number: 1, teamCount: 2 }) // the match in the app is unchanged
    expect(list[1]).toMatchObject({ number: 2, teamCount: 4 }) // the copy from the file
    expect(list[1].id).not.toBe(a.id)
    expect(list[2]).toMatchObject({ id: 'new', number: 3 })

    // Replace: the file's version takes the place of the one in the app and keeps its number.
    importMatches([normalizeMatch({ id: a.id, number: 9, teamCount: 3 })], new Set([a.id]))
    expect(getMatches()).toHaveLength(3)
    expect(findMatch(a.id)).toMatchObject({ number: 1, teamCount: 3 })
  })
})

describe('the account limit', () => {
  beforeEach(() => useMatchesStore.setState({ limit: 2 }))
  afterEach(() => useMatchesStore.setState({ limit: null }))

  it('makes and copies matches only while there is room', () => {
    const a = createMatch()!
    createMatch()
    expect(createMatch()).toBeNull()
    expect(duplicateMatch(a.id)).toBeNull()
    expect(getMatches()).toHaveLength(2)
  })

  it('copies several matches only if all of them fit', () => {
    const a = createMatch()!
    expect(duplicateMatches([a.id, a.id])).toBe(true) // one source, one copy
    expect(getMatches()).toHaveLength(2)
    useMatchesStore.setState({ limit: 3 })
    expect(duplicateMatches(getMatches().map((m) => m.id))).toBe(false)
    expect(getMatches()).toHaveLength(2)
  })

  it('loads a file only if its new matches fit; replacing one needs no room', () => {
    const a = createMatch()!
    expect(importMatches([normalizeMatch({ number: 7 }), normalizeMatch({ number: 8 })])).toBe(false)
    expect(getMatches()).toHaveLength(1)
    expect(importMatches([normalizeMatch({ id: a.id, number: 9, teamCount: 3 })], new Set([a.id]))).toBe(true)
    expect(importMatches([normalizeMatch({ number: 7 })])).toBe(true)
    expect(getMatches()).toHaveLength(2)
  })

  it('has no limit without an account', () => {
    useMatchesStore.setState({ limit: null })
    for (let i = 0; i < 30; i++) createMatch()
    expect(getMatches()).toHaveLength(30)
  })
})

describe('other tabs of the app', () => {
  // Another tab's messages, as the other tab would send them.
  const otherTab = new BroadcastChannel('tahaddi-storage')
  followMatchesInOtherTabs()

  it('shows a match another tab saved or changed, and drops one it deleted', async () => {
    const m = normalizeMatch({ number: 1 })
    await db.matches.put(m)
    otherTab.postMessage({ kind: 'match', id: m.id })
    await waitFor(() => expect(findMatch(m.id)).toBeTruthy())

    await db.matches.put({ ...m, teamCount: 4, updatedAt: m.updatedAt + 1 } as Match)
    otherTab.postMessage({ kind: 'match', id: m.id })
    await waitFor(() => expect(findMatch(m.id)?.teamCount).toBe(4))

    await db.matches.delete(m.id)
    otherTab.postMessage({ kind: 'match', id: m.id })
    await waitFor(() => expect(findMatch(m.id)).toBeUndefined())
  })

  it('reads everything again when another tab signed out', async () => {
    createMatch()!
    await flush()
    await db.matches.clear()
    otherTab.postMessage({ kind: 'all' })
    await waitFor(() => expect(getMatches()).toHaveLength(0))
  })

  it('tells the other tabs what it saved', async () => {
    const heard: unknown[] = []
    otherTab.onmessage = (e) => heard.push(e.data)
    const m = createMatch()!
    await waitFor(() => expect(heard).toContainEqual({ kind: 'match', id: m.id }))
    otherTab.onmessage = null
  })
})
