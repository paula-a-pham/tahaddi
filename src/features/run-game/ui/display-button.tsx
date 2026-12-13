import { t } from '@/shared/texts'
import { Icon } from '@/shared/ui'
import { openDisplay, useDisplayStore } from '../model/display-link'

const TITLES = { on: 'displayOn', muted: 'displayMuted', off: 'displayOff' } as const

/** Opens the audience screen; its dot shows the state: green = connected, orange = click it to enable sound, grey = closed. */
export function DisplayButton() {
  const state = useDisplayStore((s) => s.state)
  return (
    <button
      className={`display-btn display-btn--${state}`}
      type="button"
      title={t(TITLES[state])}
      aria-label={`${t('openDisplay')} — ${t(TITLES[state])}`}
      onClick={openDisplay}
    >
      <Icon name="screen" />
      <span>{t('openDisplay')}</span>
      <i className="display-btn__dot" />
    </button>
  )
}
