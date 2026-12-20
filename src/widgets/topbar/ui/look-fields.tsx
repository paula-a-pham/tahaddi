import { useRef } from 'react'
import { THEMES, imageToDataUrl, type Look } from '@/entities/look'
import { t } from '@/shared/texts'
import { Icon, showToast } from '@/shared/ui'
import './look-fields.css'

/** The look: theme and logo. The settings dialog saves them when "تم" is pressed. */
export function LookFields({ look, onChange }: { look: Look; onChange: (change: Partial<Look>) => void }) {
  const file = useRef<HTMLInputElement>(null)
  const pickLogo = async (f: File | undefined) => {
    if (!f) return
    try {
      onChange({ logo: await imageToDataUrl(f) })
    } catch {
      showToast(t('logoError'))
    }
    if (file.current) file.current.value = ''
  }
  return (
    <fieldset className="look">
      <legend className="look__title">{t('look')}</legend>

      <div className="field">
        <span id="look-theme">{t('theme')}</span>
        <div className="look__row" role="group" aria-labelledby="look-theme">
          {THEMES.map((theme) => (
            <button
              key={theme}
              type="button"
              className={`seg ${look.theme === theme ? 'is-on' : ''}`}
              aria-pressed={look.theme === theme}
              onClick={() => onChange({ theme })}
            >
              {t(`theme_${theme}`)}
            </button>
          ))}
        </div>
      </div>


      <div className="field">
        <span>{t('logo')}</span>
        <div className="look__row look__logo">
          <span className="brand__logo">{look.logo ? <img className="brand-mark" src={look.logo} alt={t('logo')} /> : <Icon name="trophy" />}</span>
          <button className="btn btn--small" type="button" onClick={() => file.current?.click()}>
            {t('logoUpload')}
          </button>
          {look.logo && (
            <button className="btn btn--ghost btn--small btn--danger" type="button" onClick={() => onChange({ logo: null })}>
              {t('logoRemove')}
            </button>
          )}
          <input ref={file} type="file" accept="image/*" hidden aria-label={t('logoUpload')} onChange={(e) => void pickLogo(e.target.files?.[0])} />
        </div>
      </div>
    </fieldset>
  )
}
