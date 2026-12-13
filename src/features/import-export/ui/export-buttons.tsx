import { getCompetition } from '@/entities/competition'
import { useMatchesStore, type Match } from '@/entities/match'
import { t } from '@/shared/texts'
import { Icon } from '@/shared/ui'
import { exportAll, exportOne } from '../model/files'

/** "Save a backup": every match and the competition name, as a file. */
export function ExportAllButton() {
  const matches = useMatchesStore((s) => s.matches)
  return (
    <button className="btn btn--small" type="button" disabled={!matches.length} onClick={() => exportAll(matches, getCompetition())}>
      {t('exportAll')}
    </button>
  )
}

/** Download one match as a file: an icon button, or a button with text. */
export function ExportMatchButton({ match, withText }: { match: Match; withText?: boolean }) {
  const onClick = () => exportOne(match, getCompetition())
  return withText ? (
    <button className="btn" type="button" onClick={onClick}>
      <Icon name="download" /> {t('exportMatch')}
    </button>
  ) : (
    <button className="icon-btn" type="button" onClick={onClick} title={t('exportMatch')} aria-label={t('exportMatch')}>
      <Icon name="download" />
    </button>
  )
}
