import { cleanText } from '@/shared/lib'
import type { QuestionType } from './types'

/** Two questions are the same when type and text match (and the choices, since "choose the correct answer" texts repeat). */
export const questionKey = (q: { type: QuestionType; text: string; choices?: string[] }) =>
  [q.type, cleanText(q.text)].concat(q.type === 'mcq' ? (q.choices ?? []).map(cleanText) : []).join('|')

