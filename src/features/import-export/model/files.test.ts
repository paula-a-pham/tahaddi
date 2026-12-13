import { describe, expect, it } from 'vitest'
import { parseFile } from './files'

describe('reading a file', () => {
  it('reads a backup from the old app or this one', () => {
    const file = JSON.stringify({
      app: 'quiz-competition',
      version: 3,
      competition: 'دوري',
      matches: [{ id: 'a', number: 2, status: 'ready', main: [{ type: 'tf', text: 'س', answer: 0 }] }],
    })
    const data = parseFile(file)
    expect(data.competition).toBe('دوري')
    expect(data.matches[0]).toMatchObject({ id: 'a', number: 2, status: 'ready' })
    expect(data.matches[0].main[0]).toMatchObject({ type: 'tf', text: 'س', answer: 0 })
  })

  it('accepts a plain list of matches', () => {
    expect(parseFile(JSON.stringify([{ id: 'x' }])).matches).toHaveLength(1)
  })

  it('refuses a file with no matches, or that is not JSON', () => {
    expect(() => parseFile('{"matches": []}')).toThrow()
    expect(() => parseFile('hello')).toThrow()
  })
})
