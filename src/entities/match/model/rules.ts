import { t } from '@/shared/texts'
import { HELP_ICONS, MIN_CHOICES_TO_REMOVE } from './constants'
import type { HelpKind, Match, MatchStatus, Question } from './types'

/** A played match is locked: it can only be viewed (history) or copied. */
export const isPlayed = (m: Match) => !!m.lastResult

export const statusOf = (m: Match): MatchStatus => (isPlayed(m) ? 'played' : m.status === 'draft' ? 'draft' : 'ready')

export const matchTitle = (m: Pick<Match, 'number'>) => t('matchName', { n: m.number })

/** Team indices by score, highest first (equal scores keep their team order). */
export const rankOrder = (scores: number[]) => scores.map((_, i) => i).sort((a, b) => scores[b] - scores[a] || a - b)

/** The number for a new match: one more than the highest. */
export const nextNumber = (matches: Match[]) => matches.reduce((max, m) => Math.max(max, m.number), 0) + 1

/** Sorted by number; matches with no number or a repeated one get the next free number. */
export function numberMatches(list: Match[]): Match[] {
  const sorted = [...list].sort((a, b) => (a.number || 1e9) - (b.number || 1e9) || a.createdAt - b.createdAt)
  const used = new Set<number>()
  let next = 1
  return sorted.map((m) => {
    let number = m.number
    if (!number || used.has(number)) {
      while (used.has(next)) next++
      number = next
    }
    used.add(number)
    return number === m.number ? m : { ...m, number }
  })
}

const CHOICE_LETTERS = ['أ', 'ب', 'ج', 'د']
/** The letter shown before a choice (أ، ب، ج، د). */
export const choiceLetter = (i: number) => CHOICE_LETTERS[i] ?? String(i + 1)

/** The choices as shown: the two words for true/false, the written choices for multiple choice, none otherwise. */
export const questionChoices = (q: Pick<Question, 'type' | 'choices'>): string[] =>
  q.type === 'tf' ? [t('true'), t('false')] : q.type === 'mcq' ? q.choices : []

/** "Remove 2 wrong answers" works on multiple choice questions with at least 3 choices. */
export const canRemoveTwo = (q: Pick<Question, 'type' | 'choices'>) => q.type === 'mcq' && q.choices.length >= MIN_CHOICES_TO_REMOVE

/** A help's name and icon. */
export const helpInfo = (kind: HelpKind) => ({ id: kind, name: t(`help_${kind}`), icon: HELP_ICONS[kind] })
