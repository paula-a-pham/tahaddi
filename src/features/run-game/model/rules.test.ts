import { describe, expect, it } from 'vitest'
import { createQuestion, normalizeMatch, type Question } from '@/entities/match'
import * as rules from './rules'
import type { Game } from './types'

const tf = (answer: 0 | 1 = 0): Question => ({ ...createQuestion('tf'), text: 'س', answer })
const essay = (): Question => ({ ...createQuestion('essay'), text: 'مقالي', model: 'نموذج' })
const mcq = (choices: string[], answer = 0): Question => ({ ...createQuestion('mcq'), text: 'اختر', choices, answer })

function game(opts: { main?: Question[]; backup?: Question[]; teams?: string[]; settings?: object; helps?: string[] } = {}): Game {
  const match = normalizeMatch({
    id: 'm1',
    number: 1,
    status: 'ready',
    teamCount: (opts.teams ?? ['أ', 'ب']).length,
    main: opts.main ?? [tf(), tf()],
    backup: opts.backup ?? [tf(), tf(), tf(), tf()],
    settings: opts.settings,
    helps: opts.helps,
  })
  return rules.newGame(match, opts.teams ?? ['أ', 'ب'])
}

/** Open question i, answer it (choice or judged), and finish the countdown. */
function play(g: Game, i: number, value: number | 'correct' | 'wrong', t = 0) {
  rules.openQuestion(g, i, t)
  rules.selectAnswer(g, value, t)
  return rules.finishReveal(g, t + rules.REVEAL_MS)
}

describe('starting', () => {
  it('names empty teams "Team N" and gives each team its helps', () => {
    const g = game({ teams: ['الأسود', '  '] })
    expect(g.teams.map((x) => x.name)).toEqual(['الأسود', 'الفريق 2'])
    expect(g.teams[0].helps).toEqual({ friend: true, book: true })
    expect(g).toMatchObject({ phase: 'board', turn: 0, pool: 'main' })
  })
})

describe('a question', () => {
  it('opens with the timer stopped at the full time', () => {
    const g = game({ settings: { questionTime: 30 } })
    expect(rules.openQuestion(g, 1, 1000)).toBe('open')
    expect(g.q).toMatchObject({ index: 1, team: 0, running: false, started: false, remaining: 30000 })
    expect(rules.openQuestion(g, 0, 1000)).toBeNull() // only from the board
  })

  it('pauses and resumes the timer', () => {
    const g = game()
    rules.openQuestion(g, 0, 0)
    rules.togglePause(g, 1000)
    expect(g.q).toMatchObject({ running: true, started: true, endsAt: 61000 })
    rules.togglePause(g, 11000)
    expect(g.q).toMatchObject({ running: false, remaining: 50000 })
  })

  it('a help adds time once per match and lowers the points', () => {
    const g = game({ settings: { helpTime: 30, points: 2, helpPoints: 1 } })
    rules.openQuestion(g, 0, 0)
    expect(rules.useHelp(g, 'friend')).toBe('help')
    expect(rules.useHelp(g, 'friend')).toBeNull()
    expect(g.q!.remaining).toBe(90000)
    expect(rules.pointsFor(g, g.q!)).toBe(1)
    rules.selectAnswer(g, 0, 0)
    rules.finishReveal(g, 3000)
    expect(g.teams[0].score).toBe(1)
  })

  it('a correct answer scores after the countdown; a wrong one scores nothing', () => {
    const g = game()
    rules.openQuestion(g, 0, 0)
    expect(rules.selectAnswer(g, 0, 0)).toBe('reveal')
    expect(g.teams[0].score).toBe(0)
    expect(rules.finishReveal(g, 3000)).toBe('correct')
    expect(g.teams[0].score).toBe(2)
    rules.continueGame(g, 3000)
    expect(play(g, 1, 1)).toBe('wrong')
    expect(g.teams[1].score).toBe(0)
  })

  it('the organizer judges essay questions', () => {
    const g = game({ main: [essay(), tf()] })
    expect(play(g, 0, 'correct')).toBe('correct')
    expect(g.log[0]).toMatchObject({ type: 'essay', outcome: 'correct', points: 2, selected: null, model: 'نموذج' })
  })

  it('a timeout waits for the organizer, then logs the question as a timeout', () => {
    const g = game()
    rules.openQuestion(g, 0, 0)
    rules.togglePause(g, 0)
    expect(rules.timeOut(g)).toBe('timeout')
    expect(g.phase).toBe('timeout')
    expect(g.log).toHaveLength(0)
    rules.showAnswer(g, 70000)
    expect(g.phase).toBe('result')
    expect(g.log[0]).toMatchObject({ outcome: 'timeout', points: 0 })
  })
})

describe('turns and the end', () => {
  it('teams take turns in order, and the highest score wins', () => {
    const g = game({ main: [tf(), tf(), tf()], teams: ['أ', 'ب', 'ج'] })
    play(g, 0, 0)
    rules.continueGame(g, 0)
    expect(g.turn).toBe(1)
    play(g, 1, 1)
    rules.continueGame(g, 0)
    expect(g.turn).toBe(2)
    play(g, 2, 1)
    expect(rules.continueGame(g, 0)).toBe('winner')
    expect(g).toMatchObject({ phase: 'finished', winner: 0 })
  })

  it('a tie goes to the tie-break with only the tied teams, using the questions that divide equally', () => {
    const g = game({ main: [tf(), tf(), tf()], backup: [tf(), tf(), tf(), tf(), tf()], teams: ['أ', 'ب', 'ج'] })
    play(g, 0, 0) // A +2
    rules.continueGame(g, 0)
    play(g, 1, 0) // B +2
    rules.continueGame(g, 0)
    play(g, 2, 1) // C wrong
    expect(rules.continueGame(g, 0)).toBe('tie')
    expect(g.tbTeams).toEqual([0, 1])
    expect(rules.isOut(g, 2)).toBe(true)
    expect(rules.tieCount(g)).toEqual({ n: 4, each: 2 })
    rules.startTiebreak(g)
    expect(g).toMatchObject({ pool: 'backup', phase: 'board', turn: 0 })
    expect(g.match.backup).toHaveLength(4)
    // C can't be changed by hand during the tie-break
    rules.adjustScore(g, 2, 5, 0)
    expect(g.teams[2].score).toBe(0)
    play(g, 0, 0) // A
    rules.continueGame(g, 0)
    expect(g.turn).toBe(1) // C is skipped
    for (const i of [1, 2, 3]) {
      play(g, i, 1)
      rules.continueGame(g, 0)
    }
    expect(g).toMatchObject({ phase: 'finished', winner: 0 })
  })

  it('with too few tie-break questions the organizer can only end it as a draw', () => {
    const g = game({ backup: [tf()] })
    play(g, 0, 1)
    rules.continueGame(g, 0)
    play(g, 1, 1)
    rules.continueGame(g, 0)
    expect(g).toMatchObject({ phase: 'tie', noBackup: true })
    expect(rules.startTiebreak(g)).toBeNull()
    expect(rules.finish(g, 'draw', 0)).toBe('tie')
  })

  it('with no tie-break questions at all, a tie ends as a draw', () => {
    const g = game({ backup: [] })
    play(g, 0, 1)
    rules.continueGame(g, 0)
    play(g, 1, 1)
    expect(rules.continueGame(g, 0)).toBe('tie')
    expect(g).toMatchObject({ phase: 'finished', winner: 'draw' })
  })

  it('the tie-break has its own time and points, and no helps', () => {
    const g = game({ settings: { questionTime: 60, points: 2, helpPoints: 1, tieTime: 20, tiePoints: 5 }, helps: ['friend', 'time'] })
    play(g, 0, 1)
    rules.continueGame(g, 0)
    play(g, 1, 1)
    rules.continueGame(g, 0)
    rules.startTiebreak(g)
    rules.openQuestion(g, 0, 0)
    expect(g.q).toMatchObject({ pool: 'backup', remaining: 20000 })
    expect(rules.canUseHelp(g, 'friend')).toBe(false)
    expect(rules.useHelp(g, 'time')).toBeNull()
    rules.selectAnswer(g, 0, 0)
    rules.finishReveal(g, rules.REVEAL_MS)
    expect(g.teams[0].score).toBe(5)
  })

  it('ending early: the leader wins, or it is a draw', () => {
    const g = game()
    expect(rules.endNow(g, 0)).toBe('tie')
    expect(g.winner).toBe('draw')
    const h = game()
    rules.adjustScore(h, 1, 1, 0)
    expect(rules.endNow(h, 0)).toBe('winner')
    expect(h.winner).toBe(1)
  })
})

describe('changing a score by hand', () => {
  it('never goes below 0, and clicks in a row are one history line', () => {
    const g = game()
    rules.adjustScore(g, 0, -1, 0)
    expect(g.log).toHaveLength(0)
    rules.adjustScore(g, 0, 1, 0)
    rules.adjustScore(g, 0, 1, 0)
    expect(g.log).toEqual([{ kind: 'adjust', team: 0, delta: 2, at: 0 }])
    rules.adjustScore(g, 0, -1, 0)
    rules.adjustScore(g, 0, -1, 0)
    expect(g.log).toEqual([])
  })

  it('still works after the end, and the winner follows the scores', () => {
    const g = game()
    rules.adjustScore(g, 0, 2, 0)
    rules.endNow(g, 0)
    expect(g.winner).toBe(0)
    rules.adjustScore(g, 1, 2, 5)
    expect(g.phase).toBe('finished')
    expect(g.winner).toBe('draw')
    rules.adjustScore(g, 1, 1, 6)
    expect(g.winner).toBe(1)
    expect(g.teams.map((x) => x.score)).toEqual([2, 3])
  })
})

describe('chosen helps', () => {
  it('gives each team only the helps the match chose, each once', () => {
    const match = normalizeMatch({
      id: 'm', number: 1, status: 'ready', main: [tf(), tf()], backup: [tf(), tf(), tf(), tf()],
      helps: ['hint', 'time'],
    })
    const g = rules.newGame(match, ['أ', 'ب'])
    expect(g.teams[0].helps).toEqual({ hint: true, time: true })
    rules.openQuestion(g, 0, 0)
    expect(rules.useHelp(g, 'friend')).toBeNull() // not a help of this match
    expect(rules.useHelp(g, 'time')).toBe('help')
    expect(g.teams[0].helps.time).toBe(false)
    expect(g.q!.helpsUsed).toEqual(['time'])
  })

  it('allows only one help in a question; the others wait for the team\'s next question', () => {
    const g = game({ main: [tf(), tf(), tf(), tf()], helps: ['hint', 'time'] })
    rules.openQuestion(g, 0, 0)
    expect(rules.useHelp(g, 'hint')).toBe('help')
    expect(rules.canUseHelp(g, 'time')).toBe(false)
    expect(rules.useHelp(g, 'time')).toBeNull()
    expect(g.q!.helpsUsed).toEqual(['hint'])
    expect(g.teams[0].helps.time).toBe(true)
    rules.selectAnswer(g, 0, 0)
    rules.finishReveal(g, rules.REVEAL_MS)
    rules.continueGame(g, 0)
    play(g, 1, 0) // team 2's turn
    rules.continueGame(g, 0)
    rules.openQuestion(g, 2, 0) // team 1 again
    expect(g.q!.team).toBe(0)
    expect(rules.canUseHelp(g, 'time')).toBe(true)
  })
})

describe('remove 2 wrong answers', () => {
  it('takes away 2 wrong choices, never the right one, adds the extra time, and counts as a help', () => {
    const g = game({ main: [mcq(['أ', 'ب', 'ج', 'د'], 2), tf()], helps: ['remove'], settings: { helpTime: 30, points: 2, helpPoints: 1 } })
    rules.openQuestion(g, 0, 0)
    expect(rules.useHelp(g, 'remove', () => 0)).toBe('help')
    expect(g.q!.removed).toEqual([0, 1])
    expect(g.q!.remaining).toBe(90000)
    expect(rules.useHelp(g, 'remove')).toBeNull() // once per match
    rules.selectAnswer(g, 2, 0)
    rules.finishReveal(g, rules.REVEAL_MS)
    expect(g.teams[0].score).toBe(1)
  })

  it('whatever the random pick, the 2 removed are wrong choices', () => {
    for (const r of [0, 0.3, 0.6, 0.99]) {
      const g = game({ main: [mcq(['أ', 'ب', 'ج', 'د'], 1), tf()], helps: ['remove'] })
      rules.openQuestion(g, 0, 0)
      rules.useHelp(g, 'remove', () => r)
      expect(g.q!.removed).toHaveLength(2)
      expect(g.q!.removed).not.toContain(1)
    }
  })

  it('works only on multiple choice with 3 or more choices', () => {
    const g = game({ main: [tf(), mcq(['أ', 'ب'])], helps: ['remove'] })
    rules.openQuestion(g, 0, 0)
    expect(rules.canUseHelp(g, 'remove')).toBe(false) // true/false
    expect(rules.useHelp(g, 'remove')).toBeNull()
    const h = game({ main: [mcq(['أ', 'ب']), tf()], helps: ['remove'] })
    rules.openQuestion(h, 0, 0)
    expect(rules.canUseHelp(h, 'remove')).toBe(false) // only 2 choices
    const k = game({ main: [mcq(['أ', 'ب', 'ج']), tf()], helps: ['remove'] })
    rules.openQuestion(k, 0, 0)
    expect(rules.canUseHelp(k, 'remove')).toBe(true)
  })
})
