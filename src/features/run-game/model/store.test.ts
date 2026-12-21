import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createQuestion, findMatch, normalizeMatch, useMatchesStore } from '@/entities/match'
import { db } from '@/shared/db'
import * as rules from './rules'
import { applyRule, clearGame, getGame, loadGame, setFxPlayer, startGame, useGameStore } from './store'

const flush = () => new Promise((r) => setTimeout(r, 20))
const fx = vi.fn()

beforeEach(async () => {
  await db.values.clear()
  fx.mockClear()
  setFxPlayer(fx)
  const q = { ...createQuestion('tf'), text: 'س', answer: 0 }
  useMatchesStore.setState({ matches: [normalizeMatch({ id: 'm1', number: 1, status: 'ready', main: [q, q], backup: [q, q, q, q] })] })
  useGameStore.setState({ game: null })
})

describe('running game', () => {
  it('starts, saves itself on the device, and survives a reload', async () => {
    expect(startGame('m1', ['أ', 'ب'])).toBe(true)
    expect(fx).toHaveBeenCalledWith('start')
    await flush()
    useGameStore.setState({ game: null })
    await loadGame()
    expect(getGame()?.teams.map((x) => x.name)).toEqual(['أ', 'ب'])
  })

  it('records the result with the match when it ends, and plays the effect', () => {
    startGame('m1', ['أ', 'ب'])
    applyRule((g) => rules.adjustScore(g, 1, 3, 0))
    applyRule((g) => rules.endNow(g, 0))
    expect(fx).toHaveBeenLastCalledWith('winner')
    expect(findMatch('m1')!.lastResult).toMatchObject({ teams: ['أ', 'ب'], scores: [0, 3], winner: 1 })
    expect(findMatch('m1')!.log).toEqual([{ kind: 'adjust', team: 1, delta: 3, at: 0 }])
  })

  it('a score fixed after the end updates the saved result, keeping when the match ended', () => {
    startGame('m1', ['أ', 'ب'])
    applyRule((g) => rules.adjustScore(g, 0, 1, 0))
    applyRule((g) => rules.endNow(g, 0))
    const at = findMatch('m1')!.lastResult!.at
    applyRule((g) => rules.adjustScore(g, 1, 2, 9))
    expect(findMatch('m1')!.lastResult).toMatchObject({ scores: [1, 2], winner: 1, at })
  })

  it('closes the game', async () => {
    startGame('m1', ['أ', 'ب'])
    clearGame()
    await flush()
    expect(getGame()).toBeNull()
    expect(await db.values.get('game')).toBeUndefined()
  })
})
