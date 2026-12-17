export const QUESTION_TYPES = ['tf', 'mcq', 'complete', 'essay'] as const
export type QuestionType = (typeof QUESTION_TYPES)[number]

/**
 * The helps a match can give: call a friend, search (any source: a book, notes…; its id stays "book" for saved data),
 * a hint (said by the organizer), extra time, and remove 2 wrong answers (multiple choice with 3 or more choices).
 */
export const HELP_KINDS = ['friend', 'book', 'hint', 'time', 'remove'] as const
export type HelpKind = (typeof HELP_KINDS)[number]

/** "main" = the match questions, "backup" = the tie-break questions. */
export type Pool = 'main' | 'backup'

export interface Question {
  id: string
  type: QuestionType
  text: string
  /** Multiple choice only (2 to 4). */
  choices: string[]
  /** The correct choice: its index (true/false: 0 = true, 1 = false). Null for complete and essay questions. */
  answer: number | null
  /** Complete: the correct answer (required). Essay: the model answer (optional). */
  model: string
  /** True/false only: the correct statement when the answer is "false" (optional). */
  correction: string
}

export interface MatchSettings {
  /** Seconds per question. */
  questionTime: number
  /** Extra seconds a help adds. */
  helpTime: number
  /** Points for a correct answer. */
  points: number
  /** Points for a correct answer after using a help. */
  helpPoints: number
  /** Tie-break: seconds per question (no helps in the tie-break). */
  tieTime: number
  /** Tie-break: points for a correct answer. */
  tiePoints: number
}

export interface MatchResult {
  teams: string[]
  scores: number[]
  /** The winning team's index, or "draw". */
  winner: number | 'draw'
  /** When the match ended (ms since 1970). */
  at: number
}

export type Outcome = 'correct' | 'wrong' | 'timeout'

/** One question a team was asked, as it happened. */
export interface QuestionLog {
  kind?: undefined
  pool: Pool
  index: number
  team: number
  type: QuestionType
  text: string
  /** The choices as shown (true/false: the two words). */
  choices: string[]
  answer: number | null
  model: string
  correction: string
  /** The choice the team picked (null for judged questions and timeouts). */
  selected: number | null
  outcome: Outcome
  points: number
  helpsUsed: HelpKind[]
  at: number
}

/** A score the organizer changed by hand. Several clicks in a row are one entry. */
export interface AdjustLog {
  kind: 'adjust'
  team: number
  delta: number
  at: number
}

export type LogEntry = QuestionLog | AdjustLog

export interface Match {
  id: string
  /** "Match number N": unique, shown as the match's name. */
  number: number
  /** A draft can't be played until it's saved (then it's "ready"). */
  status: 'draft' | 'ready'
  settings: MatchSettings
  main: Question[]
  backup: Question[]
  teamCount: number
  /** The helps each team gets, in the fixed order (each once per match). */
  helps: HelpKind[]
  createdAt: number
  updatedAt: number
  /** Set once the match is played. A played match is locked. */
  lastResult: MatchResult | null
  /** What happened to each question in the played match (null: played before history was kept, or not played). */
  log: LogEntry[] | null
}

export type MatchStatus = 'draft' | 'ready' | 'played'
