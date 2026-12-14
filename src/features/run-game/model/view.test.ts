import { describe, expect, it } from 'vitest'
import { createQuestion, normalizeMatch } from '@/entities/match'
import * as rules from './rules'
import { buildView } from './view'

const q = { ...createQuestion('mcq'), text: 'س', choices: ['أ', 'ب'], answer: 1 }
const match = normalizeMatch({ id: 'm', number: 3, status: 'ready', main: [q, q], backup: [q, q, q, q] })

describe('what the audience sees', () => {
  it('shows the competition and played results when no match is running', () => {
    const played = { ...match, lastResult: { teams: ['أ', 'ب'], scores: [2, 0], winner: 0 as const, at: 1 } }
    const look = { theme: 'christmas' as const, appName: 'دوري الأبطال', logo: null }
    expect(buildView(null, [match, played], 'دوري', look)).toEqual({
      phase: 'idle',
      competition: 'دوري',
      look,
      results: [{ number: 3, teams: ['أ', 'ب'], scores: [2, 0], winner: 0 }],
    })
  })

  it('never shows the correct answer before the result', () => {
    const g = rules.newGame(match, ['أ', 'ب'])
    rules.openQuestion(g, 0, 0)
    let v = buildView(g, [], '')
    expect(v.phase).toBe('question')
    if (v.phase === 'idle') return
    expect(v.q).toMatchObject({ text: 'س', choices: ['أ', 'ب'], correct: null, selected: null, outcome: null })
    rules.selectAnswer(g, 0, 0)
    v = buildView(g, [], '')
    if (v.phase === 'idle') return
    expect(v.q).toMatchObject({ selected: 0, correct: null, outcome: null })
    rules.finishReveal(g, 3000)
    v = buildView(g, [], '')
    if (v.phase === 'idle') return
    expect(v.q).toMatchObject({ selected: 0, correct: 1, outcome: 'wrong' })
    expect(v.tiles).toEqual([true, false])
  })
})
