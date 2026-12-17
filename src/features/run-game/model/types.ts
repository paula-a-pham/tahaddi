import type { HelpKind, LogEntry, Match, Outcome, Pool } from '@/entities/match'

export type Phase = 'board' | 'question' | 'reveal' | 'timeout' | 'result' | 'tie' | 'finished'

/** Effects the audience sees and hears (sound plus confetti, flash, or shake). */
export type FxName = 'start' | 'open' | 'help' | 'reveal' | 'correct' | 'wrong' | 'timeout' | 'tie' | 'winner'

export interface GameTeam {
  name: string
  score: number
  /** true = still available. */
  helps: Record<HelpKind, boolean>
}

/** The open question. Times are in ms; the timer waits until the organizer starts it. */
export interface GameQuestion {
  pool: Pool
  index: number
  team: number
  helpsUsed: HelpKind[]
  /** The 2 wrong choices taken away by "remove 2 wrong answers" (none until it is used; older saved games have none). */
  removed?: number[]
  total: number
  remaining: number
  endsAt: number
  running: boolean
  started: boolean
  selected: number | null
  /** The outcome while the 3-2-1 countdown runs. */
  pending: 'correct' | 'wrong' | null
  outcome: Outcome | null
  revealAt: number
}

export interface Game {
  matchId: string
  /** A copy of the match: editing the match later doesn't change a running game. */
  match: Match
  teams: GameTeam[]
  turn: number
  pool: Pool
  opened: Record<Pool, number[]>
  phase: Phase
  q: GameQuestion | null
  winner: number | 'draw' | null
  noBackup: boolean
  /** The teams tied for first that play the tie-break. */
  tbTeams: number[] | null
  log: LogEntry[]
}
