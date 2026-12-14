export const THEMES = ['classic', 'christmas'] as const
export type Theme = (typeof THEMES)[number]

/** How the app looks, on the organizer screen and the audience screen. */
export interface Look {
  theme: Theme
  /** The app's name in the top bar and on the audience screen; empty = the default name. */
  appName: string
  /** The organizer's logo as an image (data URL), shown instead of the trophy. */
  logo: string | null
}

export const DEFAULT_LOOK: Look = { theme: 'classic', appName: '', logo: null }

export function normalizeLook(value: unknown): Look {
  const src = value && typeof value === 'object' ? (value as Record<string, unknown>) : {}
  return {
    theme: THEMES.includes(src.theme as Theme) ? (src.theme as Theme) : 'classic',
    appName: typeof src.appName === 'string' ? src.appName : '',
    logo: typeof src.logo === 'string' && src.logo.startsWith('data:image/') ? src.logo : null,
  }
}
