import { describe, expect, it } from 'vitest'
import { createQuestion, normalizeMatch, normalizeQuestion } from './normalize'

describe('normalizeQuestion', () => {
  it('keeps a valid multiple choice question as it is', () => {
    const q = normalizeQuestion({ id: 'q1', type: 'mcq', text: 'س', choices: ['أ', 'ب', 'ج'], answer: 2 })
    expect(q).toEqual({ id: 'q1', type: 'mcq', text: 'س', choices: ['أ', 'ب', 'ج'], answer: 2, model: '', correction: '' })
  })

  it('gives multiple choice at least 2 and at most 4 choices', () => {
    expect(normalizeQuestion({ type: 'mcq', choices: ['a'] }).choices).toEqual(['a', ''])
    expect(normalizeQuestion({ type: 'mcq', choices: ['a', 'b', 'c', 'd', 'e'] }).choices).toHaveLength(4)
  })

  it('drops an answer that points to no choice', () => {
    expect(normalizeQuestion({ type: 'mcq', choices: ['a', 'b'], answer: 5 }).answer).toBeNull()
    expect(normalizeQuestion({ type: 'tf', answer: 2 }).answer).toBeNull()
    expect(normalizeQuestion({ type: 'tf', answer: 1 }).answer).toBe(1)
  })

  it('gives judged questions no choices and no answer', () => {
    const q = normalizeQuestion({ type: 'essay', choices: ['a', 'b'], answer: 0 })
    expect(q.choices).toEqual([])
    expect(q.answer).toBeNull()
  })

  it('keeps the correct choice of an old "complete" question as its written answer', () => {
    expect(normalizeQuestion({ type: 'complete', choices: ['x', 'y'], answer: 1 }).model).toBe('y')
  })

  it('keeps a correction only on true/false questions', () => {
    expect(normalizeQuestion({ type: 'tf', correction: 'c' }).correction).toBe('c')
    expect(normalizeQuestion({ type: 'mcq', correction: 'c' }).correction).toBe('')
  })

  it('turns an unknown type into multiple choice and gives a missing id a new one', () => {
    const q = normalizeQuestion({ type: 'other' })
    expect(q.type).toBe('mcq')
    expect(q.id).toMatch(/.{8,}/)
  })

  it('makes a new multiple choice question with 4 empty choices', () => {
    expect(createQuestion('mcq').choices).toEqual(['', '', '', ''])
    expect(createQuestion('tf').choices).toEqual([])
  })
})

describe('normalizeMatch', () => {
  it('fills in a new draft from nothing', () => {
    const m = normalizeMatch(undefined)
    expect(m).toMatchObject({ number: 0, status: 'draft', main: [], backup: [], teamCount: 2, lastResult: null, log: null })
    expect(m.settings).toEqual({ questionTime: 60, helpTime: 30, points: 2, helpPoints: 1 })
  })

  it('keeps settings between 0 and 3600 and ignores others', () => {
    const m = normalizeMatch({ settings: { questionTime: 90, helpTime: -5, points: 99999, helpPoints: 'x' } })
    expect(m.settings).toEqual({ questionTime: 90, helpTime: 30, points: 2, helpPoints: 1 })
  })

  it('keeps the team count between 2 and 4', () => {
    expect(normalizeMatch({ teamCount: 9 }).teamCount).toBe(4)
    expect(normalizeMatch({ teamCount: 1 }).teamCount).toBe(2)
    expect(normalizeMatch({ teamCount: 3 }).teamCount).toBe(3)
  })

  it('keeps a valid result and drops a broken one', () => {
    const ok = normalizeMatch({ lastResult: { teams: ['أ', 'ب'], scores: [4, 2], winner: 0, at: 5 }, log: [{ kind: 'adjust' }] })
    expect(ok.lastResult).toEqual({ teams: ['أ', 'ب'], scores: [4, 2], winner: 0, at: 5 })
    expect(ok.log).toHaveLength(1)
    expect(normalizeMatch({ lastResult: { teams: ['أ'], scores: [1], winner: 0 } }).lastResult).toBeNull()
    expect(normalizeMatch({ lastResult: { teams: ['أ', 'ب'], scores: [1, 2], winner: 7 } }).lastResult).toBeNull()
  })

  it('has no log when the match was not played', () => {
    expect(normalizeMatch({ log: [{ kind: 'adjust' }] }).log).toBeNull()
  })
})

describe('helps', () => {
  it('gives matches made before helps could be chosen the two old helps', () => {
    expect(normalizeMatch({}).helps).toEqual(['friend', 'book'])
  })

  it('keeps only the 4 known helps, once each, in the fixed order', () => {
    expect(normalizeMatch({ helps: [] }).helps).toEqual([])
    expect(normalizeMatch({ helps: ['time', 'rocket', 'friend', 'time'] }).helps).toEqual(['friend', 'time'])
  })
})
