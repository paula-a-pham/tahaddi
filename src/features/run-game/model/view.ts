import { helpInfo, isJudged, matchTitle, questionChoices, type Match } from '@/entities/match'
import * as rules from './rules'
import type { Game } from './types'
import type { View, ViewLook } from '@/shared/display-protocol'

const DEFAULT_VIEW_LOOK: ViewLook = { theme: 'classic', appName: '', logo: null }

/** What the audience may see. The correct answer is only included once the result is shown. */
export function buildView(game: Game | null, matches: Match[], competition: string, look: ViewLook = DEFAULT_VIEW_LOOK): View {
  if (!game) {
    return {
      phase: 'idle',
      competition,
      look,
      results: matches
        .filter((m) => m.lastResult)
        .sort((a, b) => a.number - b.number)
        .map((m) => ({ number: m.number, teams: [...m.lastResult!.teams], scores: [...m.lastResult!.scores], winner: m.lastResult!.winner })),
    }
  }
  const gq = game.q
  const q = rules.currentQuestion(game)
  const showResult = game.phase === 'result'
  return {
    phase: game.phase,
    competition,
    look,
    matchName: matchTitle(game.match),
    pool: game.pool,
    turn: game.turn,
    winner: game.winner,
    noBackup: game.noBackup,
    tbTeams: game.tbTeams ? [...game.tbTeams] : null,
    helpTime: game.match.settings.helpTime,
    // No helps in the tie-break.
    helps: game.pool === 'backup' ? [] : game.match.helps.map(helpInfo),
    teams: game.teams.map((tm) => ({ name: tm.name, score: tm.score, helps: { ...tm.helps } })),
    tiles: game.match[game.pool].map((_, i) => game.opened[game.pool].includes(i)),
    q:
      gq && q
        ? {
            pool: gq.pool,
            number: gq.index + 1,
            team: gq.team,
            type: q.type,
            text: q.text,
            choices: [...questionChoices(q)],
            worth: rules.pointsFor(game, gq),
            helpsUsed: [...gq.helpsUsed],
            removed: [...(gq.removed ?? [])],
            timer: { endsAt: gq.endsAt, remaining: gq.remaining, running: gq.running, total: gq.total, started: gq.started },
            revealAt: gq.revealAt,
            selected: game.phase === 'question' ? null : gq.selected,
            outcome: showResult || game.phase === 'timeout' ? gq.outcome : null,
            correct: showResult && !isJudged(q.type) ? q.answer : null,
            model: showResult ? q.model : '',
            correction: showResult && q.type === 'tf' ? q.correction : '',
          }
        : null,
  }
}
