import { setCompetition, useCompetitionStore } from '@/entities/competition'
import { updateLook, useLookStore } from '@/entities/look'
import { t } from '@/shared/texts'
import { Icon, Modal } from '@/shared/ui'
import { InstallField } from './install-field'
import { LookFields } from './look-fields'

/** The gear's dialog: the app's name, the competition's name, and the look. Changes save right away. */
export function SettingsDialog({ onClose }: { onClose: () => void }) {
  const name = useCompetitionStore((s) => s.name)
  const appName = useLookStore((s) => s.look.appName)
  return (
    <Modal
      title={t('settingsTitle')}
      icon="gear"
      closeLabel={t('done')}
      onClose={onClose}
      footer={
        <button className="btn btn--gold" type="button" onClick={onClose}>
          <Icon name="check" /> {t('done')}
        </button>
      }
    >
      <label className="field field--with-hint">
        <span>{t('appNameLabel')}</span>
        <input
          type="text"
          dir="auto"
          value={appName}
          placeholder={t('appName')}
          autoFocus
          onChange={(e) => updateLook({ appName: e.target.value })}
          onKeyDown={(e) => e.key === 'Enter' && onClose()}
        />
      </label>
      <p className="muted small field-hint">{t('appNameHint')}</p>
      <label className="field">
        <span>{t('competitionName')}</span>
        <input
          type="text"
          dir="auto"
          value={name}
          placeholder={t('competitionPlaceholder')}
          onChange={(e) => setCompetition(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && onClose()}
        />
      </label>
      <LookFields />
      <InstallField />
    </Modal>
  )
}
