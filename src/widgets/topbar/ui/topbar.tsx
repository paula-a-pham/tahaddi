import { useState } from 'react'
import { useCompetitionStore } from '@/entities/competition'
import { DisplayButton } from '@/features/run-game'
import { t } from '@/shared/texts'
import { Icon } from '@/shared/ui'
import { SettingsDialog } from './settings-dialog'

/** The bar at the top of every organizer screen: the app's name, this year's competition, the settings, and the audience screen. */
export function Topbar() {
  const competition = useCompetitionStore((s) => s.name)
  const [settingsOpen, setSettingsOpen] = useState(false)
  return (
    <header className="topbar">
      <div className="topbar__inner">
        <div className="brand">
          <span className="brand__logo">
            <Icon name="trophy" />
          </span>
          <span className="brand__text">
            <strong>{t('appName')}</strong>
            <small dir="auto">{competition}</small>
          </span>
        </div>
        <div className="topbar__actions">
          <button
            className="icon-btn settings-btn"
            type="button"
            title={t('settingsTitle')}
            aria-label={t('settingsTitle')}
            onClick={() => setSettingsOpen(true)}
          >
            <Icon name="gear" />
          </button>
          <DisplayButton />
        </div>
      </div>
      {settingsOpen && <SettingsDialog onClose={() => setSettingsOpen(false)} />}
    </header>
  )
}
