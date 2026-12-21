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
  type TeamCount,
} from '@/entities/match'
import { ExportAllButton, ExportMatchButton, ImportButton } from '@/features/import-export'
import { clearGame, getGame, useGameStore } from '@/features/run-game'
import { isLargeScreen } from '@/shared/lib'
import { navigate } from '@/shared/router'
import { t } from '@/shared/texts'
import { Icon, askConfirm } from '@/shared/ui'
import './home.css'

/** Matches are played on a computer with a large screen; a phone or tablet only prepares and reviews them. */
const canPlay = isLargeScreen()

/** Start a ready match (a running one is closed first, after asking). */
async function play(match: Match) {
  if (!canPlay) return
  if (getGame() && !(await askConfirm({ title: t('confirmStartTitle'), text: t('confirmStart'), yes: t('confirmStartYes') }))) return
  clearGame()
  navigate({ name: 'setup', id: match.id })
}

/** A match is running: go back to it, or close it. */
function ResumeBanner() {
  const game = useGameStore((s) => s.game)
  if (!game || !canPlay) return null
  return (
    <div className="banner">
      <span className="banner__dot" />
      <span className="banner__text">{t('resumeBanner', { name: matchTitle(game.match) })}</span>
      <button className="btn btn--gold" type="button" onClick={() => navigate({ name: 'control' })}>
        <Icon name="play" /> {t('resume')}
      </button>
      <button className="btn btn--ghost" type="button" onClick={() =>
          void askConfirm({ title: t('confirmDiscardTitle'), text: t('confirmDiscard'), yes: t('confirmDiscardYes') }).then((yes) => yes && clearGame())
        }>
        {t('discard')}
      </button>
    </div>
  )
}

function MatchCard({ match }: { match: Match }) {
  const status = statusOf(match)
  const onDelete = async () => {
    if (await askConfirm({ title: t('confirmDeleteMatchTitle'), text: t('confirmDeleteMatch', { name: matchTitle(match) }), yes: t('delete') })) deleteMatch(match.id)
  }
  return (
    <article className={`match match--${status}`}>
      <div className="match__head">
        <h2>{matchTitle(match)}</h2>
        <StatusBadge match={match} />
      </div>
      <p className="match__meta">
        {t(`teamsOption_${match.teamCount as TeamCount}`)} · {t('questionsCount', { n: match.main.length })} ·{' '}
        {t('backupCount', { n: match.backup.length })} · {t('timeSummary', { s: match.settings.questionTime })}
      </p>
      {match.lastResult && <ResultMini result={match.lastResult} />}
      <div className="match__actions">
        {(status === 'draft' || (status === 'ready' && !canPlay)) && (
          <button className="btn btn--primary btn--wide" type="button" onClick={() => navigate({ name: 'editor', id: match.id })}>
            <Icon name="edit" /> {t('edit')}
          </button>
        )}
        {status === 'ready' && canPlay && (
          <button className="btn btn--gold btn--wide" type="button" onClick={() => play(match)}>
            <Icon name="play" /> {t('play')}
          </button>
        )}
        {status === 'played' && (
          <button className="btn btn--wide" type="button" onClick={() => navigate({ name: 'history', id: match.id })}>
            <Icon name="history" /> {t('viewHistory')}
          </button>
        )}
        {status === 'ready' && canPlay && (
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
        <ExportMatchButton match={match} />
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
  const limit = useMatchesStore((s) => s.limit)
  return (
    <>
      <ResumeBanner />
      <div className="page-head">
        <h1 className="page-head__title">
          {t('matches')} <span className="count">{limit === null ? matches.length : t('countOf', { n: matches.length, max: limit })}</span>
        </h1>
        <div className="row">
          <ImportButton />
          <ExportAllButton />
        </div>
      </div>
      <div className="matches">
        <button className="match match--new" type="button" onClick={() => {
            const m = createMatch()
            if (m) navigate({ name: 'editor', id: m.id })
          }}>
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
