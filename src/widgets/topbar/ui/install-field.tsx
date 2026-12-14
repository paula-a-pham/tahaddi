import { installApp, useInstallStore } from '@/shared/lib'
import { t } from '@/shared/texts'
import { Icon } from '@/shared/ui'

/** Installing the app on this device: a button where the browser offers it, otherwise the steps. */
export function InstallField() {
  const state = useInstallStore((s) => s.state)
  return (
    <fieldset className="look">
      <legend className="look__title">{t('install')}</legend>
      <div className="field">
        {state === 'installed' && (
          <p className="note note--ok">
            <Icon name="check" /> {t('installDone')}
          </p>
        )}
        {state === 'available' && (
          <div>
            <button className="btn btn--small" type="button" onClick={() => void installApp()}>
              <Icon name="download" /> {t('installButton')}
            </button>
          </div>
        )}
        {state !== 'installed' && <p className="muted small look__hint">{t('installHint')}</p>}
        {state === 'ios' && <p className="muted small look__hint">{t('installIos')}</p>}
        {state === 'other' && <p className="muted small look__hint">{t('installOther')}</p>}
      </div>
    </fieldset>
  )
}
