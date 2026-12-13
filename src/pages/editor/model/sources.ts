import { cleanText } from '@/shared/lib'
import { isPlayed, questionKey, type LogEntry, type Match, type Pool, type Question } from '@/entities/match'

export interface SourceQuestion {
  question: Question
  pool: Pool
  /** "matchId/questionId": which copy of a repeated question was picked. */
  ref: string
  key: string
}

/** The questions of a match that have text, from both sections. */
export const questionsWithText = (m: Match): SourceQuestion[] =>
  (['main', 'backup'] as const).flatMap((pool) =>
    m[pool]
      .filter((q) => cleanText(q.text))
      .map((question) => ({ question, pool, ref: `${m.id}/${question.id}`, key: questionKey(question) })),
  )

/** Questions teams have already been asked. Matches played before the history was kept count all their main questions. */
export function playedKeys(matches: Match[], runningLog: LogEntry[] = []): Set<string> {
  const keys = new Set<string>()
  const add = (list: (LogEntry | Question)[]) => {
    for (const x of list) if (!('kind' in x && x.kind === 'adjust')) keys.add(questionKey(x as Question))
  }
  for (const m of matches.filter(isPlayed)) add(m.log ?? m.main)
  add(runningLog)
  return keys
}

/** True when another match has questions to pick from. */
export const hasOtherQuestions = (matches: Match[], matchId: string) =>
  matches.some((m) => m.id !== matchId && questionsWithText(m).length > 0)
