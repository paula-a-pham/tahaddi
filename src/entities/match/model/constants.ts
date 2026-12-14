import type { HelpKind, MatchSettings } from './types'

export const DEFAULT_SETTINGS: MatchSettings = { questionTime: 60, helpTime: 30, points: 2, helpPoints: 1 }
export const MAX_CHOICES = 4
export const MIN_TEAMS = 2
export const MAX_TEAMS = 4
export const TEAM_COUNTS = [2, 3, 4] as const
export const MIN_BACKUP_PER_TEAM = 2
/** The highest value a match setting can have (seconds or points). */
export const MAX_SETTING = 3600

/** A new match gets the two helps of the old app. */
export const DEFAULT_HELPS: HelpKind[] = ['friend', 'book']

/** The icon of each help. */
export const HELP_ICONS = { friend: 'friend', book: 'book', hint: 'hint', time: 'timer' } as const satisfies Record<HelpKind, string>
