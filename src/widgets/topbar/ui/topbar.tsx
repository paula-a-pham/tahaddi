import { t } from '@/shared/texts'
import { Icon } from '@/shared/ui'

/** The bar at the top of every organizer screen: the app's name. */
export function Topbar() {
  return (
    <header className="topbar">
      <div className="topbar__inner">
        <div className="brand">
          <span className="brand__logo">
            <Icon name="trophy" />
          </span>
          <span className="brand__text">
            <strong>{t('appName')}</strong>
          </span>
        </div>
      </div>
    </header>
  )
}
