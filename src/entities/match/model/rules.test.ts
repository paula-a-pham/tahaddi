import { describe, expect, it } from 'vitest'
import { normalizeMatch } from './normalize'
import { matchTitle, nextNumber, numberMatches, rankOrder, statusOf } from './rules'

describe('match rules', () => {
  it('names a match by its number', () => {
    expect(matchTitle({ number: 3 })).toBe('المباراة رقم 3')
  })

  it('tells draft, ready, and played apart', () => {
    expect(statusOf(normalizeMatch({}))).toBe('draft')
    expect(statusOf(normalizeMatch({ status: 'ready' }))).toBe('ready')
    expect(statusOf(normalizeMatch({ status: 'ready', lastResult: { teams: ['a', 'b'], scores: [1, 0], winner: 0 } }))).toBe('played')
  })

  it('ranks teams by score, keeping team order for equal scores', () => {
    expect(rankOrder([3, 5, 3, 1])).toEqual([1, 0, 2, 3])
  })

  it('numbers a new match one above the highest', () => {
    expect(nextNumber([])).toBe(1)
    expect(nextNumber([normalizeMatch({ number: 2 }), normalizeMatch({ number: 7 })])).toBe(8)
  })

  it('gives matches without a number, or with a repeated one, the next free number', () => {
    const list = numberMatches([
      normalizeMatch({ number: 2, createdAt: 1 }),
      normalizeMatch({ number: 2, createdAt: 2 }),
      normalizeMatch({ number: 0, createdAt: 3 }),
    ])
    expect(list.map((m) => m.number)).toEqual([2, 1, 3])
  })
})
