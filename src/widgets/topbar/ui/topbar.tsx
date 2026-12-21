import { useEffect, useState } from 'react'
import { useCompetitionStore } from '@/entities/competition'
import { AccountButton } from '@/features/account'
import { BrandMark, appNameOf, useLookStore } from '@/entities/look'
import { DisplayButton } from '@/features/run-game'
import { isLargeScreen } from '@/shared/lib'
import { t } from '@/shared/texts'
import { Icon } from '@/shared/ui'
import { GuideDialog } from './guide-dialog'
import { SettingsDialog } from './settings-dialog'

/** The bar at the top of every organizer screen: the app's name (the organizer can change it), this year's competition, the guide, the settings, and the audience screen (on a large screen only). */
export function Topbar() {
  const competition = useCompetitionStore((s) => s.name)
  const logo = useLookStore((s) => s.look.logo)
  const appName = useLookStore((s) => appNameOf(s.look))
  useEffect(() => {
    document.title = `${appName} — ${t('organizer')}`
  }, [appName])
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [guideOpen, setGuideOpen] = useState(false)
  return (
    <header className="topbar">
      <div className="topbar__inner">
        <div className="brand">
          <span className="brand__logo">
            <BrandMark logo={logo} />
          </span>
          <span className="brand__text">
            <strong dir="auto">{appName}</strong>
            <small dir="auto">{competition}</small>
          </span>
        </div>
        <div className="topbar__actions">
          <button className="icon-btn guide-btn" type="button" title={t('guide')} aria-label={t('guide')} onClick={() => setGuideOpen(true)}>
            <Icon name="info" />
          </button>
          <button
            className="icon-btn settings-btn"
            type="button"
            title={t('settingsTitle')}
            aria-label={t('settingsTitle')}
            onClick={() => setSettingsOpen(true)}
          >
            <Icon name="gear" />
          </button>
          <AccountButton />
          {isLargeScreen() && <DisplayButton />}
        </div>
      </div>
      {settingsOpen && <SettingsDialog onClose={() => setSettingsOpen(false)} />}
      {guideOpen && <GuideDialog onClose={() => setGuideOpen(false)} />}
    </header>
  )
}
