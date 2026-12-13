import { beforeEach, describe, expect, it } from 'vitest'
import { db } from '@/shared/db'
import { createMatch, deleteMatch, duplicateMatch, getMatches, loadMatches, useMatchesStore } from './store'

const flush = () => new Promise((r) => setTimeout(r, 20))

beforeEach(async () => {
  await db.matches.clear()
  useMatchesStore.setState({ matches: [], loaded: false })
})

describe('matches store', () => {
  it('creates numbered drafts and saves them on the device', async () => {
    createMatch()
    createMatch()
    expect(getMatches().map((m) => m.number)).toEqual([1, 2])
    await flush()
    expect(await db.matches.count()).toBe(2)
  })

  it('loads the saved matches, sorted and numbered', async () => {
    await db.matches.bulkPut([
      { id: 'b', number: 5, createdAt: 2 },
      { id: 'a', number: 5, createdAt: 1 },
    ] as never)
    await loadMatches()
    expect(useMatchesStore.getState().loaded).toBe(true)
    expect(getMatches().map((m) => [m.id, m.number])).toEqual([
      ['a', 5],
      ['b', 1],
    ])
  })

  it('copies a match as a new draft with new ids and no result', () => {
    const m = createMatch()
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
    const m = createMatch()
    await flush()
    deleteMatch(m.id)
    expect(getMatches()).toEqual([])
    await flush()
    expect(await db.matches.count()).toBe(0)
  })
})
