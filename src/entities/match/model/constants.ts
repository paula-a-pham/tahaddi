import type { HelpKind, MatchSettings } from './types'

export const DEFAULT_SETTINGS: MatchSettings = { questionTime: 60, helpTime: 30, points: 2, helpPoints: 1, tieTime: 60, tiePoints: 2 }
/** Question times and the extra time of a help: 15 to 120 seconds. */
export const MIN_TIME = 15
export const MAX_TIME = 120
/** The settings that are times (seconds). */
export const TIME_SETTINGS = ['questionTime', 'helpTime', 'tieTime'] as const satisfies readonly (keyof MatchSettings)[]
export const MAX_CHOICES = 4
export const MIN_TEAMS = 2
export const MAX_TEAMS = 6
/** An account holds at most this many matches (played ones count too). Without an account there is no limit. */
export const ACCOUNT_MATCH_LIMIT = 25
export const TEAM_COUNTS = [2, 3, 4, 5, 6] as const
export type TeamCount = (typeof TEAM_COUNTS)[number]
/** Tie-break questions are optional; once there are any, at least 2 per team. */
export const MIN_BACKUP_PER_TEAM = 2
/** "Remove 2 wrong answers" needs a multiple choice question with at least this many choices. */
export const MIN_CHOICES_TO_REMOVE = 3
/** The highest number of points a setting can have. */
export const MAX_SETTING = 3600

/** A new match gets the two helps of the old app. */
export const DEFAULT_HELPS: HelpKind[] = ['friend', 'book']

/** The icon of each help. */
export const HELP_ICONS = { friend: 'friend', book: 'search', hint: 'hint', time: 'timer', remove: 'remove' } as const satisfies Record<HelpKind, string>
