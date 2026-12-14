import { useRef } from 'react'
import { THEMES, imageToDataUrl, updateLook, useLookStore } from '@/entities/look'
import { t } from '@/shared/texts'
import { Icon, showToast } from '@/shared/ui'
import './look-fields.css'

/** The look: theme and logo. Each change shows right away, here and on the audience screen. */
export function LookFields() {
  const look = useLookStore((s) => s.look)
  const file = useRef<HTMLInputElement>(null)
  const pickLogo = async (f: File | undefined) => {
    if (!f) return
    try {
      updateLook({ logo: await imageToDataUrl(f) })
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
              onClick={() => updateLook({ theme })}
            >
              {t(`theme_${theme}`)}
            </button>
          ))}
        </div>
        {look.theme === 'christmas' && <p className="muted small look__hint">{t('themeHint')}</p>}
      </div>


      <div className="field">
        <span>{t('logo')}</span>
        <div className="look__row look__logo">
          <span className="brand__logo">{look.logo ? <img className="brand-mark" src={look.logo} alt={t('logo')} /> : <Icon name="trophy" />}</span>
          <button className="btn btn--small" type="button" onClick={() => file.current?.click()}>
            {t('logoUpload')}
          </button>
          {look.logo && (
            <button className="btn btn--ghost btn--small btn--danger" type="button" onClick={() => updateLook({ logo: null })}>
              {t('logoRemove')}
            </button>
          )}
          <input ref={file} type="file" accept="image/*" hidden aria-label={t('logoUpload')} onChange={(e) => void pickLogo(e.target.files?.[0])} />
        </div>
        <p className="muted small look__hint">{t('logoHint')}</p>
      </div>
    </fieldset>
  )
}
