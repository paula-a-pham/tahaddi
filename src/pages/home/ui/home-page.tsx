import {
  ResultMini,
  StatusBadge,
  createMatch,
  deleteMatch,
  duplicateMatch,
  matchTitle,
  nextNumber,
  statusOf,
  useMatchesStore,
  type Match,
} from '@/entities/match'
import { navigate } from '@/shared/router'
import { t } from '@/shared/texts'
import { Icon } from '@/shared/ui'
import './home.css'

function MatchCard({ match }: { match: Match }) {
  const status = statusOf(match)
  const onDelete = () => {
    if (confirm(t('confirmDeleteMatch', { name: matchTitle(match) }))) deleteMatch(match.id)
  }
  return (
    <article className={`match match--${status}`}>
      <div className="match__head">
        <h2>{matchTitle(match)}</h2>
        <StatusBadge match={match} />
      </div>
      <p className="match__meta">
        {t(`teamsOption_${match.teamCount as 2 | 3 | 4}`)} · {t('questionsCount', { n: match.main.length })} ·{' '}
        {t('backupCount', { n: match.backup.length })} · {t('timeSummary', { s: match.settings.questionTime })}
      </p>
      {match.lastResult && <ResultMini result={match.lastResult} />}
      <div className="match__actions">
        {status === 'draft' && (
          <button className="btn btn--primary btn--wide" type="button" onClick={() => navigate({ name: 'editor', id: match.id })}>
            <Icon name="edit" /> {t('edit')}
          </button>
        )}
        {status !== 'draft' && <span className="spacer" />}
        {status === 'ready' && (
          <button
            className="icon-btn"
            type="button"
            onClick={() => navigate({ name: 'editor', id: match.id })}
            title={t('edit')}
            aria-label={t('edit')}
          >
            <Icon name="edit" />
          </button>
        )}
        <button
          className="icon-btn"
          type="button"
          onClick={() => duplicateMatch(match.id)}
          title={status === 'played' ? t('copyToEdit') : t('duplicate')}
          aria-label={status === 'played' ? t('copyToEdit') : t('duplicate')}
        >
          <Icon name="copy" />
        </button>
        <button className="icon-btn icon-btn--danger" type="button" onClick={onDelete} title={t('delete')} aria-label={t('delete')}>
          <Icon name="trash" />
        </button>
      </div>
    </article>
  )
}

/** The home screen: every match, and a button to make a new one. */
export function HomePage() {
  const matches = useMatchesStore((s) => s.matches)
  return (
    <>
      <div className="page-head">
        <h1 className="page-head__title">
          {t('matches')} <span className="count">{matches.length}</span>
        </h1>
      </div>
      <div className="matches">
        <button className="match match--new" type="button" onClick={() => navigate({ name: 'editor', id: createMatch().id })}>
          <span className="match--new__plus">
            <Icon name="plus" />
          </span>
          <span>{t('newMatch')}</span>
          <small>{matches.length ? t('matchName', { n: nextNumber(matches) }) : t('noMatches')}</small>
        </button>
        {matches.map((m) => (
          <MatchCard key={m.id} match={m} />
        ))}
      </div>
    </>
  )
}
