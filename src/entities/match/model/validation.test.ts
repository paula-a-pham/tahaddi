import { describe, expect, it } from 'vitest'
import { createQuestion, normalizeMatch } from './normalize'
import { backupIssue, matchIssues, questionIssues, tieQuestions, turnsIssue } from './validation'

const tf = (text = 'س') => ({ ...createQuestion('tf'), text, answer: 0 })

describe('question issues', () => {
  it('needs a text and a correct answer', () => {
    expect(questionIssues(createQuestion('tf'), 'سؤال 1')).toEqual(['سؤال 1: نص السؤال فارغ', 'سؤال 1: حدد الإجابة الصحيحة'])
    expect(questionIssues(tf(), 'سؤال 1')).toEqual([])
  })

  it('needs every multiple choice filled in', () => {
    const q = { ...createQuestion('mcq'), text: 'س', choices: ['أ', ''], answer: 0 }
    expect(questionIssues(q, 'سؤال 2')).toEqual(['سؤال 2: يحتاج اختيارين على الأقل بدون اختيار فارغ'])
  })

  it('needs the answer of a complete question, but not the model answer of an essay', () => {
    expect(questionIssues({ ...createQuestion('complete'), text: 'س' }, 'سؤال 3')).toEqual(['سؤال 3: اكتب الإجابة الصحيحة'])
    expect(questionIssues({ ...createQuestion('essay'), text: 'س' }, 'سؤال 3')).toEqual([])
  })
})

describe('match issues', () => {
  it('asks for questions in a new match', () => {
    expect(matchIssues(normalizeMatch({}))[0].text).toBe('أضف سؤالاً واحداً على الأقل')
  })

  it('wants the questions to divide equally between the teams', () => {
    const m = normalizeMatch({ teamCount: 3, main: [tf(), tf(), tf(), tf()] })
    expect(turnsIssue(m)).toBe('عدد الأسئلة (4) لا يناسب 3 فرق: أضف سؤالين أو احذف سؤالاً واحداً ليأخذ كل فريق نفس عدد الأسئلة.')
    expect(turnsIssue(normalizeMatch({ teamCount: 3, main: [tf()] }))).toBe(
      'عدد الأسئلة (1) لا يناسب 3 فرق: أضف سؤالين ليأخذ كل فريق نفس عدد الأسئلة.',
    )
    expect(turnsIssue(normalizeMatch({ teamCount: 2, main: [tf(), tf()] }))).toBeNull()
  })

  it('wants at least 2 tie-break questions per team', () => {
    expect(backupIssue(normalizeMatch({ teamCount: 2, backup: [] }))).toBeNull() // none at all: a tie stays a draw
    expect(backupIssue(normalizeMatch({ teamCount: 2, backup: [tf()] }))).toContain('أضف 3 أسئلة')
    expect(backupIssue(normalizeMatch({ teamCount: 2, backup: [tf(), tf(), tf(), tf()] }))).toBeNull()
  })

  it('points each question issue to its question', () => {
    const q = createQuestion('essay')
    const issues = matchIssues(normalizeMatch({ main: [q, tf()], backup: [tf(), tf(), tf(), tf()] }))
    expect(issues).toEqual([{ text: 'سؤال 1: نص السؤال فارغ', questionId: q.id }])
  })

  it('plays the most tie-break questions that divide equally', () => {
    expect(tieQuestions(9, 2)).toBe(8)
    expect(tieQuestions(9, 3)).toBe(9)
    expect(tieQuestions(9, 4)).toBe(8)
  })
})

