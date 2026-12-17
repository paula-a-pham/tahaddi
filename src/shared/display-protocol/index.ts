/*
 * How the organizer window and the audience screen talk: a BroadcastChannel between windows of the same site.
 * The organizer sends what the audience may see (the "view") and effects; the audience screen pings every 1.5 s.
 * The view includes the correct answer only once the result is shown.
 */
export const DISPLAY_CHANNEL = 'tahaddi-display'
export const PING_EVERY_MS = 1500
/** No ping for this long: the audience screen counts as closed. */
export const PING_TIMEOUT_MS = 4000

export type ViewPhase = 'board' | 'question' | 'reveal' | 'timeout' | 'result' | 'tie' | 'finished'
export type ViewFxName = 'start' | 'open' | 'help' | 'reveal' | 'correct' | 'wrong' | 'timeout' | 'tie' | 'winner'
/** A help's id. */
export type ViewHelp = string

/** A help as the audience sees it: its name and icon. */
export interface ViewHelpInfo {
  id: string
  name: string
  icon: 'friend' | 'search' | 'hint' | 'timer' | 'remove'
}
export type ViewQuestionType = 'tf' | 'mcq' | 'complete' | 'essay'

export interface ResultRow {
  number: number
  teams: string[]
  scores: number[]
  winner: number | 'draw'
}

/** How the app looks (theme, app name, logo); the audience screen follows the organizer. */
export interface ViewLook {
  theme: 'classic' | 'christmas'
  appName: string
  logo: string | null
}

export interface IdleView {
  phase: 'idle'
  competition: string
  look: ViewLook
  results: ResultRow[]
}

export interface ViewQuestion {
  pool: 'main' | 'backup'
  number: number
  team: number
  type: ViewQuestionType
  text: string
  choices: string[]
  worth: number
  helpsUsed: ViewHelp[]
  /** Choices taken away by "remove 2 wrong answers". */
  removed: number[]
  timer: { endsAt: number; remaining: number; running: boolean; total: number; started: boolean }
  revealAt: number
  selected: number | null
  outcome: 'correct' | 'wrong' | 'timeout' | null
  /** Only once the result is shown. */
  correct: number | null
  model: string
  correction: string
}

export interface GameView {
  phase: ViewPhase
  competition: string
  look: ViewLook
  matchName: string
  pool: 'main' | 'backup'
  turn: number
  winner: number | 'draw' | null
  noBackup: boolean
  tbTeams: number[] | null
  helpTime: number
  /** The match's helps, in order. */
  helps: ViewHelpInfo[]
  teams: { name: string; score: number; helps: Record<ViewHelp, boolean> }[]
  /** One per question on the board: true = already opened. */
  tiles: boolean[]
  q: ViewQuestion | null
}

export type View = IdleView | GameView

export type ToDisplay = { type: 'view'; view: View } | { type: 'fx'; fx: { name: ViewFxName; id: string } }
export type ToOrganizer = { type: 'ping'; hello: boolean; sound: boolean }

export const openChannel = () => new BroadcastChannel(DISPLAY_CHANNEL)
