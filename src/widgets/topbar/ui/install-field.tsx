import { installApp, useInstallStore } from '@/shared/lib'
import { t } from '@/shared/texts'
import { Icon } from '@/shared/ui'

/** Installing the app on this device: a button where the browser offers it (the guide has the steps for other browsers). */
export function InstallField() {
  const state = useInstallStore((s) => s.state)
  if (state !== 'installed' && state !== 'available') return null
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
      </div>
    </fieldset>
  )
}
