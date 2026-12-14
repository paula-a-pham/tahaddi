import { setChristmasSounds, startSnow, stopSnow } from '@/shared/lib'
import { t } from '@/shared/texts'
import { setTrophyIcon } from '@/shared/ui'
import type { Look } from './types'

/** The app's name: the organizer's own, or the default one. */
export const appNameOf = (look: Look) => look.appName.trim() || t('appName')

/** Put the look on this page: theme colors, snow, sounds, and the trophy or tree icon. */
export function applyLook(look: Look) {
  document.documentElement.dataset.theme = look.theme
  const christmas = look.theme === 'christmas'
  setChristmasSounds(christmas)
  setTrophyIcon(christmas ? 'tree' : 'trophy')
  if (christmas) startSnow()
  else stopSnow()
}
