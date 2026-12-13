import { setCompetition, useCompetitionStore } from '@/entities/competition'
import { t } from '@/shared/texts'
import { Icon, Modal } from '@/shared/ui'

/** The gear's dialog: this year's competition name. Changes save as you type. */
export function SettingsDialog({ onClose }: { onClose: () => void }) {
  const name = useCompetitionStore((s) => s.name)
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
      <label className="field">
        <span>{t('competitionName')}</span>
        <input
          type="text"
          dir="auto"
          value={name}
          placeholder={t('competitionPlaceholder')}
          autoFocus
          onFocus={(e) => e.target.select()}
          onChange={(e) => setCompetition(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && onClose()}
        />
      </label>
    </Modal>
  )
}
