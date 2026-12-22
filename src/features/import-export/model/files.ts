import { getCompetition } from '@/entities/competition'
import { normalizeMatch, type Match } from '@/entities/match'

/** The file format. It is the same as the old app's, so files move between the two. */
interface BackupFile {
  app: 'quiz-competition'
  version: 3
  exportedAt: string
  competition: string
  matches: Match[]
}

const today = () => new Date().toISOString().slice(0, 10)

function download(data: BackupFile, filename: string) {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(a.href), 1000)
}

const fileData = (matches: Match[], competition: string): BackupFile => ({
  app: 'quiz-competition',
  version: 3,
  exportedAt: new Date().toISOString(),
  competition,
  matches,
})

/** All matches and the competition name, as a backup file. */
export const exportAll = (matches: Match[], competition: string) => download(fileData(matches, competition), `quiz-backup-${today()}.json`)

/** One match as a file. */
export const exportOne = (m: Match, competition: string) => download(fileData([m], competition), `match-${m.number}-${today()}.json`)

/** The chosen matches as one file (import reads it like a backup). */
export const exportMatches = (matches: Match[]) =>
  matches.length === 1
    ? exportOne(matches[0], getCompetition())
    : download(fileData(matches, getCompetition()), `matches-${today()}.json`)

export interface ImportedFile {
  matches: Match[]
  competition: string
}

/** Read a backup or single-match file (a list of matches is accepted too). Throws when it isn't one. */
export function parseFile(text: string): ImportedFile {
  const data: unknown = JSON.parse(text)
  const obj = data && typeof data === 'object' ? (data as Record<string, unknown>) : {}
  const list = Array.isArray(data) ? data : obj.matches
  if (!Array.isArray(list) || !list.length) throw new Error('no matches')
  return { matches: list.map(normalizeMatch), competition: typeof obj.competition === 'string' ? obj.competition : '' }
}
