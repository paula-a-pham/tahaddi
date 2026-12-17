import { questionWord, t } from '@/shared/texts'
import { MIN_BACKUP_PER_TEAM, type TeamCount } from './constants'
import { hasChoices, isJudged } from './normalize'
import type { Match, Pool, Question } from './types'

/** "Question 3" or "Backup 3". */
export const questionLabel = (pool: Pool, index: number) => t(pool === 'main' ? 'qLabel' : 'bLabel', { n: index + 1 })

const teamsText = (n: number) => t(`teamsOption_${n as TeamCount}`)

/** What is missing in one question, as messages that start with `label`. */
export function questionIssues(q: Question, label: string): string[] {
  const errs: string[] = []
  if (!q.text.trim()) errs.push(t('err_text', { q: label }))
  if (hasChoices(q.type) && (q.choices.length < 2 || q.choices.some((c) => !c.trim()))) errs.push(t('err_choices', { q: label }))
  if (!isJudged(q.type) && q.answer === null) errs.push(t('err_answer', { q: label }))
  if (q.type === 'complete' && !q.model.trim()) errs.push(t('err_model', { q: label }))
  return errs
}

export const isQuestionComplete = (q: Question) => questionIssues(q, '').length === 0

/** Every team must get the same number of questions: the count must divide by the number of teams. */
export function turnsIssue(m: Match): string | null {
  const n = m.teamCount
  const q = m.main.length
  const extra = q % n
  if (!q || !extra) return null
  const add = questionWord(n - extra)
  return q - extra > 0
    ? t('unevenFix', { q, n: teamsText(n), add, remove: questionWord(extra) })
    : t('unevenFixAdd', { q, n: teamsText(n), add })
}

/** Tie-break questions are optional (a tie then stays a draw); once there are any: at least 2 per team, then any number. */
export function backupIssue(m: Match): string | null {
  const q = m.backup.length
  if (!q) return null
  const min = m.teamCount * MIN_BACKUP_PER_TEAM
  return q < min ? t('backupMin', { q, min, add: questionWord(min - q) }) : null
}

/** How many tie-break questions `teams` tied teams play: the most that divides equally between them. */
export const tieQuestions = (total: number, teams: number) => total - (total % teams)

export interface MatchIssue {
  text: string
  /** The question it belongs to, so the list can open it. */
  questionId?: string
  /** Or the part of the editor to go to. */
  goto?: 'teams' | 'backup'
}

/** Everything that must be fixed before the match can be saved. */
export function matchIssues(m: Match): MatchIssue[] {
  const issues: MatchIssue[] = m.main.length ? [] : [{ text: t('err_none') }]
  const turns = turnsIssue(m)
  if (turns) issues.push({ text: turns, goto: 'teams' })
  const backup = backupIssue(m)
  if (backup) issues.push({ text: backup, goto: 'backup' })
  for (const pool of ['main', 'backup'] as const) {
    m[pool].forEach((q, i) => {
      for (const text of questionIssues(q, questionLabel(pool, i))) issues.push({ text, questionId: q.id })
    })
  }
  return issues
}

export const canSave = (m: Match) => matchIssues(m).length === 0
