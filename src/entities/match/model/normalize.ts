import { newId } from '@/shared/lib'
import { DEFAULT_HELPS, DEFAULT_SETTINGS, MAX_CHOICES, MAX_SETTING, MAX_TEAMS, MAX_TIME, MIN_TEAMS, MIN_TIME, TIME_SETTINGS } from './constants'
import {
  HELP_KINDS,
  QUESTION_TYPES,
  type HelpKind,
  type LogEntry,
  type Match,
  type MatchResult,
  type MatchSettings,
  type Question,
  type QuestionType,
} from './types'

/* Saved data and imported files can be old or broken: these functions always return a valid match or question. */

type Loose = Record<string, unknown>

/** A time setting within 15–120 seconds. */
export const clampTime = (seconds: number) => Math.min(MAX_TIME, Math.max(MIN_TIME, Math.round(seconds)))
const asObject = (value: unknown): Loose => (value && typeof value === 'object' ? (value as Loose) : {})
const isQuestionType = (value: unknown): value is QuestionType => QUESTION_TYPES.includes(value as QuestionType)

/** Multiple choice questions have choices to click. */
export const hasChoices = (type: QuestionType) => type === 'mcq'
/** Complete and essay questions are judged by the organizer (no choices). */
export const isJudged = (type: QuestionType) => type === 'complete' || type === 'essay'

export function normalizeQuestion(value: unknown): Question {
  const src = asObject(value)
  const type = isQuestionType(src.type) ? src.type : 'mcq'
  const srcChoices = Array.isArray(src.choices) ? src.choices.map((c) => String(c ?? '')) : []
  let choices: string[] = []
  if (hasChoices(type)) {
    choices = srcChoices.slice(0, MAX_CHOICES)
    while (choices.length < 2) choices.push('')
  }
  const max = type === 'tf' ? 2 : choices.length
  let answer = typeof src.answer === 'number' ? src.answer : null
  let model = String(src.model ?? '')
  // Older "complete" questions had choices: keep their correct choice as the written answer.
  if (type === 'complete' && !model.trim() && answer !== null && srcChoices[answer]) model = srcChoices[answer]
  if (isJudged(type) || answer === null || !Number.isInteger(answer) || answer < 0 || answer >= max) answer = null
  return {
    id: typeof src.id === 'string' && src.id ? src.id : newId(),
    type,
    text: String(src.text ?? ''),
    choices,
    answer,
    model,
    correction: type === 'tf' ? String(src.correction ?? '') : '',
  }
}

/** A new, empty question of this type (multiple choice starts with 4 empty choices). */
export const createQuestion = (type: QuestionType): Question =>
  normalizeQuestion({ type, choices: hasChoices(type) ? ['', '', '', ''] : [] })

/** The match's helps, in the fixed order; matches made before helps could be chosen get the two old ones. */
function normalizeHelps(value: unknown): HelpKind[] {
  if (!Array.isArray(value)) return [...DEFAULT_HELPS]
  return HELP_KINDS.filter((k) => value.includes(k))
}

function normalizeResult(value: unknown): MatchResult | null {
  const r = asObject(value)
  const teams = r.teams
  const scores = r.scores
  if (!Array.isArray(teams) || teams.length < MIN_TEAMS || teams.length > MAX_TEAMS) return null
  if (!Array.isArray(scores) || scores.length !== teams.length) return null
  const winner = r.winner
  const validWinner = winner === 'draw' || (Number.isInteger(winner) && (winner as number) >= 0 && (winner as number) < teams.length)
  if (!validWinner) return null
  return { teams: teams.map(String), scores: scores.map(Number), winner: winner as number | 'draw', at: Number(r.at) || 0 }
}

export function normalizeMatch(value: unknown): Match {
  const src = asObject(value)
  const srcSettings = asObject(src.settings)
  // Matches made before the tie-break had its own settings: it used the match's time and points.
  const settings = { ...DEFAULT_SETTINGS, tieTime: srcSettings.questionTime, tiePoints: srcSettings.points } as Record<keyof MatchSettings, unknown>
  for (const key of Object.keys(DEFAULT_SETTINGS) as (keyof MatchSettings)[]) {
    const v = Math.round(Number(srcSettings[key] ?? settings[key]))
    if (!Number.isFinite(v) || v < 0 || v > MAX_SETTING) settings[key] = DEFAULT_SETTINGS[key]
    else settings[key] = (TIME_SETTINGS as readonly string[]).includes(key) ? clampTime(v) : v
  }
  const lastResult = normalizeResult(src.lastResult)
  const now = Date.now()
  return {
    id: typeof src.id === 'string' && src.id ? src.id : newId(),
    number: Number(src.number) > 0 ? Math.round(Number(src.number)) : 0,
    status: src.status === 'ready' ? 'ready' : 'draft',
    settings: settings as MatchSettings,
    main: Array.isArray(src.main) ? src.main.map(normalizeQuestion) : [],
    backup: Array.isArray(src.backup) ? src.backup.map(normalizeQuestion) : [],
    teamCount: Math.min(MAX_TEAMS, Math.max(MIN_TEAMS, Math.round(Number(src.teamCount)) || MIN_TEAMS)),
    helps: normalizeHelps(src.helps),
    createdAt: Number(src.createdAt) || now,
    updatedAt: Number(src.updatedAt) || Number(src.createdAt) || now,
    lastResult,
    // Matches played before the history was kept have no log.
    log: lastResult && Array.isArray(src.log) ? (src.log.filter((x) => x && typeof x === 'object') as LogEntry[]) : null,
  }
}
