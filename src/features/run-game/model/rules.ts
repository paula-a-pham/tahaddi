import {
  canRemoveTwo,
  isJudged,
  questionChoices,
  tieQuestions,
  type HelpKind,
  type Match,
  type Question,
} from '@/entities/match'
import { clone } from '@/shared/lib'
import { t } from '@/shared/texts'
import type { FxName, Game, GameQuestion } from './types'

/*
 * The match rules. Each change takes the game (a copy the caller may change) and returns the effect to play, if any.
 * Times come from `now` so the rules can be tested.
 */

/** Seconds of the 3-2-1 countdown before the answer shows. */
export const REVEAL_MS = 3000

export function newGame(match: Match, names: string[]): Game {
  return {
    matchId: match.id,
    match: clone(match),
    teams: names.map((name, i) => ({
      name: name.trim() || t('defaultTeam', { n: i + 1 }),
      score: 0,
      helps: Object.fromEntries(match.helps.map((k) => [k, true])) as Record<HelpKind, boolean>,
    })),
    turn: 0,
    pool: 'main',
    opened: { main: [], backup: [] },
    phase: 'board',
    q: null,
    winner: null,
    noBackup: false,
    tbTeams: null,
    log: [],
  }
}

export const currentQuestion = (g: Game): Question | null => (g.q ? g.match[g.q.pool][g.q.index] : null)
/** Points for a correct answer: the tie-break has its own; in the match, a help gives fewer. */
export const pointsFor = (g: Game, gq: GameQuestion) =>
  gq.pool === 'backup' ? g.match.settings.tiePoints : gq.helpsUsed.length ? g.match.settings.helpPoints : g.match.settings.points

/** Can the answering team use this help now? Not in the tie-break; "remove 2" only on multiple choice with 3 or more choices. */
export function canUseHelp(g: Game, kind: HelpKind): boolean {
  const gq = g.q
  const q = currentQuestion(g)
  if (g.phase !== 'question' || !gq || !q || gq.pool === 'backup') return false
  // One help per question: after a help, the team's other helps wait for its next question.
  if (gq.helpsUsed.length) return false
  if (!g.match.helps.includes(kind) || !g.teams[gq.team].helps[kind]) return false
  return kind !== 'remove' || canRemoveTwo(q)
}
/** The team whose turn it is, or the team answering the open question. */
export const activeTeam = (g: Game) => (g.q ? g.q.team : g.turn)

/** Out of play: during a tie between other teams (the tie screen and the tie-break), shown grayed with its score locked. */
export const isOut = (g: Game, i: number) =>
  g.phase !== 'finished' && (g.phase === 'tie' || g.pool === 'backup') && !!g.tbTeams?.length && !g.tbTeams.includes(i)

const allTeams = (g: Game) => g.teams.map((_, i) => i)
/** Teams still competing: everyone, or only the tied leaders during the tie-break. */
const inPlay = (g: Game) => (g.pool === 'backup' && g.tbTeams?.length ? g.tbTeams : allTeams(g))

/** The next team in `list` after `from`, going round in team order (1, 2, 3, 4, 1…). */
function nextIn(g: Game, list: number[], from: number, includeSelf: boolean) {
  const n = g.teams.length
  for (let k = includeSelf ? 0 : 1; k <= n; k++) {
    const i = (from + k) % n
    if (list.includes(i)) return i
  }
  return list[0]
}

/** Teams in `list` with the highest score. */
export function topTeams(g: Game, list = allTeams(g)) {
  const best = Math.max(...list.map((i) => g.teams[i].score))
  return list.filter((i) => g.teams[i].score === best)
}

/** The single leading team, or null when the lead is shared. */
export function leader(g: Game) {
  const top = topTeams(g)
  return top.length === 1 ? top[0] : null
}

/** How many tie-break questions the tied teams will play, and how many each. */
export function tieCount(g: Game) {
  const teams = (g.tbTeams ?? topTeams(g)).length
  const n = tieQuestions(g.match.backup.length, teams)
  return { n, each: n / teams }
}

export function openQuestion(g: Game, i: number, now: number): FxName | null {
  if (g.phase !== 'board' || g.opened[g.pool].includes(i) || !g.match[g.pool][i]) return null
  const total = (g.pool === 'backup' ? g.match.settings.tieTime : g.match.settings.questionTime) * 1000
  g.opened[g.pool].push(i)
  g.q = {
    pool: g.pool,
    index: i,
    team: g.turn,
    helpsUsed: [],
    removed: [],
    total,
    remaining: total,
    endsAt: now + total,
    running: false,
    started: false,
    selected: null,
    pending: null,
    outcome: null,
    revealAt: 0,
  }
  g.phase = 'question'
  return 'open'
}

export function useHelp(g: Game, kind: HelpKind, random: () => number = Math.random): FxName | null {
  const gq = g.q
  const q = currentQuestion(g)
  if (!gq || !q || !canUseHelp(g, kind)) return null
  g.teams[gq.team].helps[kind] = false
  gq.helpsUsed.push(kind)
  if (kind === 'remove') {
    // Take away 2 of the wrong choices, picked at random.
    const wrong = q.choices.map((_, i) => i).filter((i) => i !== q.answer)
    const removed: number[] = []
    while (removed.length < 2 && wrong.length) removed.push(wrong.splice(Math.floor(random() * wrong.length), 1)[0])
    gq.removed = removed.sort((a, b) => a - b)
  }
  const extra = g.match.settings.helpTime * 1000
  gq.total += extra
  if (gq.running) gq.endsAt += extra
  else gq.remaining += extra
  return 'help'
}

/** Start, pause, or resume the timer. */
export function togglePause(g: Game, now: number): null {
  const gq = g.q
  if (g.phase !== 'question' || !gq) return null
  if (gq.running) {
    gq.remaining = Math.max(0, gq.endsAt - now)
    gq.running = false
  } else {
    gq.endsAt = now + gq.remaining
    gq.running = true
    gq.started = true
  }
  return null
}

/** One line per question in the match history. */
function logQuestion(g: Game, now: number) {
  const gq = g.q
  const q = currentQuestion(g)
  if (!gq || !q || !gq.outcome) return
  g.log.push({
    pool: gq.pool,
    index: gq.index,
    team: gq.team,
    type: q.type,
    text: q.text,
    choices: [...questionChoices(q)],
    answer: q.answer,
    model: q.model,
    correction: q.correction,
    selected: gq.selected,
    outcome: gq.outcome,
    points: gq.outcome === 'correct' ? pointsFor(g, gq) : 0,
    helpsUsed: [...gq.helpsUsed],
    at: now,
  })
}

/** The organizer clicked the team's answer (a choice index, or "correct"/"wrong" for judged questions). */
export function selectAnswer(g: Game, value: number | 'correct' | 'wrong', now: number): FxName | null {
  const gq = g.q
  const q = currentQuestion(g)
  if (g.phase !== 'question' || !gq || !q) return null
  if (gq.running) {
    gq.remaining = Math.max(0, gq.endsAt - now)
    gq.running = false
  }
  if (isJudged(q.type)) {
    gq.selected = null
    gq.pending = value === 'correct' ? 'correct' : 'wrong'
  } else {
    gq.selected = Number(value)
    gq.pending = gq.selected === q.answer ? 'correct' : 'wrong'
  }
  gq.revealAt = now + REVEAL_MS
  g.phase = 'reveal'
  return 'reveal'
}

/** The 3-2-1 countdown ended: show the result. */
export function finishReveal(g: Game, now: number): FxName | null {
  const gq = g.q
  if (g.phase !== 'reveal' || !gq?.pending) return null
  gq.outcome = gq.pending
  if (gq.outcome === 'correct') g.teams[gq.team].score += pointsFor(g, gq)
  g.phase = 'result'
  logQuestion(g, now)
  return gq.outcome
}

/** Time ran out: it counts as wrong, and the game waits until the organizer shows the answer. */
export function timeOut(g: Game): FxName | null {
  const gq = g.q
  if (g.phase !== 'question' || !gq?.running) return null
  gq.running = false
  gq.remaining = 0
  gq.outcome = 'timeout'
  g.phase = 'timeout'
  return 'timeout'
}

export function showAnswer(g: Game, now: number): null {
  if (g.phase !== 'timeout') return null
  g.phase = 'result'
  logQuestion(g, now)
  return null
}

export function finish(g: Game, winner: number | 'draw', now: number): FxName {
  if (g.phase === 'timeout') logQuestion(g, now) // ended while waiting on a timeout: keep that question in the history
  g.phase = 'finished'
  g.winner = winner
  g.q = null
  return winner === 'draw' ? 'tie' : 'winner'
}

function toTie(g: Game, teams: number[], noBackup: boolean): FxName {
  g.tbTeams = teams
  g.phase = 'tie'
  g.noBackup = noBackup
  return 'tie'
}

/** After a result: the next team's turn, or the end (a winner, or a tie). */
export function continueGame(g: Game, now: number): FxName | null {
  const gq = g.q
  if (g.phase !== 'result' || !gq) return null
  g.q = null

  if (gq.pool === 'main') {
    g.turn = nextIn(g, allTeams(g), gq.team, false)
    if (g.opened.main.length < g.match.main.length) {
      g.phase = 'board'
      return null
    }
    const top = topTeams(g)
    if (top.length === 1) return finish(g, top[0], now)
    // No tie-break questions in this match: the tie stays a draw.
    if (!g.match.backup.length) return finish(g, 'draw', now)
    return toTie(g, top, g.match.backup.length < top.length)
  }

  // Tie-break: played like a normal match. Every tied team stays in until the last question, then the highest score wins.
  const list = inPlay(g)
  g.turn = nextIn(g, list, gq.team, false)
  if (g.opened.backup.length < g.match.backup.length) {
    g.phase = 'board'
    return null
  }
  const top = topTeams(g, list)
  if (top.length === 1) return finish(g, top[0], now)
  return toTie(g, top, true)
}

export function startTiebreak(g: Game): null {
  if (g.phase !== 'tie' || g.noBackup) return null
  if (!g.tbTeams?.length) g.tbTeams = topTeams(g)
  // Extra questions are left out of this game only (g.match is a copy; the saved match keeps them).
  g.match.backup = g.match.backup.slice(0, tieQuestions(g.match.backup.length, g.tbTeams.length))
  g.turn = nextIn(g, g.tbTeams, g.turn, true)
  g.pool = 'backup'
  g.phase = 'board'
  g.noBackup = false
  return null
}

/**
 * The organizer changed a score by hand, at any time, even after the end. Several clicks in a row for the same team are
 * one history line. After the end, the winner follows the scores: the single leader, or a draw when the top is shared.
 */
export function adjustScore(g: Game, team: number, delta: number, now: number): null {
  if (isOut(g, team) || !g.teams[team]) return null
  const tm = g.teams[team]
  const before = tm.score
  tm.score = Math.max(0, tm.score + delta)
  if (tm.score === before) return null
  const last = g.log[g.log.length - 1]
  if (last && last.kind === 'adjust' && last.team === team) {
    last.delta += tm.score - before
    if (!last.delta) g.log.pop()
  } else {
    g.log.push({ kind: 'adjust', team, delta: tm.score - before, at: now })
  }
  if (g.phase === 'finished') g.winner = leader(g) ?? 'draw'
  return null
}

/** End the match now: the leader wins, or it's a draw. */
export function endNow(g: Game, now: number): FxName | null {
  if (g.phase === 'finished') return null
  const lead = leader(g)
  return finish(g, lead === null ? 'draw' : lead, now)
}
