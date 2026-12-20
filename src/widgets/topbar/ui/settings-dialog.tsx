import { useState } from 'react'
import { getCompetition, setCompetition } from '@/entities/competition'
import { getLook, updateLook, type Look } from '@/entities/look'
import { t } from '@/shared/texts'
import { Icon, Modal } from '@/shared/ui'
import { InstallField } from './install-field'
import { LookFields } from './look-fields'

/** The gear's dialog: the app's name, the competition's name, and the look.
 * Nothing is saved until "تم"; ✕, Esc or a click outside leave everything as it was. */
export function SettingsDialog({ onClose }: { onClose: () => void }) {
  const [look, setLook] = useState<Look>(getLook)
  const [name, setName] = useState(getCompetition)
  const change = (c: Partial<Look>) => setLook((l) => ({ ...l, ...c }))

  const lookChanged = () => {
    const saved = getLook()
    return look.theme !== saved.theme || look.appName !== saved.appName || look.logo !== saved.logo
  }
  const save = () => {
    if (lookChanged()) updateLook({ theme: look.theme, appName: look.appName, logo: look.logo })
    if (name !== getCompetition()) setCompetition(name)
    onClose()
  }

  return (
    <Modal
      title={t('settingsTitle')}
      icon="gear"
      closeLabel={t('cancel')}
      onClose={onClose}
      // A click outside doesn't throw away changes by mistake.
      canCloseOutside={() => !lookChanged() && name === getCompetition()}
      footer={
        <button className="btn btn--gold" type="button" onClick={save}>
          <Icon name="check" /> {t('done')}
        </button>
      }
    >
      <label className="field">
        <span>{t('appNameLabel')}</span>
        <input
          type="text"
          dir="auto"
          value={look.appName}
          placeholder={t('appName')}
          autoFocus
          onChange={(e) => change({ appName: e.target.value })}
          onKeyDown={(e) => e.key === 'Enter' && save()}
        />
      </label>
      <label className="field">
        <span>{t('competitionName')}</span>
        <input
          type="text"
          dir="auto"
          value={name}
          placeholder={t('competitionPlaceholder')}
          onChange={(e) => setName(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && save()}
        />
      </label>
      <LookFields look={look} onChange={change} />
      <InstallField />
    </Modal>
  )
}
