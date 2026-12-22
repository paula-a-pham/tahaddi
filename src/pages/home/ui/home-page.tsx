import { useState } from 'react'
import {
  ResultMini,
  StatusBadge,
  createMatch,
  deleteMatch,
  deleteMatches,
  duplicateMatch,
  duplicateMatches,
  matchTitle,
  nextNumber,
  statusOf,
  useMatchesStore,
  type Match,
  type TeamCount,
} from '@/entities/match'
import { ExportAllButton, ExportMatchButton, ImportButton, exportMatches } from '@/features/import-export'
import { clearGame, getGame, useGameStore } from '@/features/run-game'
import { isLargeScreen } from '@/shared/lib'
import { navigate } from '@/shared/router'
import { t } from '@/shared/texts'
import { Icon, SelectBar, askConfirm } from '@/shared/ui'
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

/** One match. While choosing many, the whole card ticks its checkbox and its buttons hide. */
function MatchCard({ match, pick }: { match: Match; pick?: { checked: boolean; onToggle: () => void } }) {
  const status = statusOf(match)
  const onDelete = async () => {
    if (await askConfirm({ title: t('confirmDeleteMatchTitle'), text: t('confirmDeleteMatch', { name: matchTitle(match) }), yes: t('delete') })) deleteMatch(match.id)
  }
  const classes = ['match', `match--${status}`, pick && 'is-picking', pick?.checked && 'is-picked']
  return (
    <article
      className={classes.filter(Boolean).join(' ')}
      // the checkbox handles keys; a click anywhere else on the card ticks it too
      onClick={pick ? (e) => (e.target as HTMLElement).closest('input') || pick.onToggle() : undefined}
    >
      <div className="match__head">
        {pick && (
          <input
            className="match__pick"
            type="checkbox"
            checked={pick.checked}
            onChange={pick.onToggle}
            aria-label={`${t('selectMatch')} — ${matchTitle(match)}`}
          />
        )}
        <h2>{matchTitle(match)}</h2>
        <StatusBadge match={match} />
      </div>
      <p className="match__meta">
        {t(`teamsOption_${match.teamCount as TeamCount}`)} · {t('questionsCount', { n: match.main.length })} ·{' '}
        {t('backupCount', { n: match.backup.length })} · {t('timeSummary', { s: match.settings.questionTime })}
      </p>
      {match.lastResult && <ResultMini result={match.lastResult} />}
      {!pick && (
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
      )}
    </article>
  )
}

/** The home screen: every match, and a button to make a new one. */
export function HomePage() {
  const matches = useMatchesStore((s) => s.matches)
  const limit = useMatchesStore((s) => s.limit)
  /** The chosen matches while choosing many, else null. */
  const [picked, setPicked] = useState<string[] | null>(null)
  const chosen = picked ? matches.filter((m) => picked.includes(m.id)) : []
  const ids = chosen.map((m) => m.id)
  const toggle = (id: string) => setPicked((p) => p && (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]))

  const deleteChosen = async () => {
    if (await askConfirm({ title: t('confirmDeleteMatchesTitle'), text: t('confirmDeleteMatches', { n: ids.length }), yes: t('delete') })) {
      deleteMatches(ids)
      setPicked(null)
    }
  }

  return (
    <>
      <ResumeBanner />
      <div className="page-head">
        <h1 className="page-head__title">
          {t('matches')} <span className="count">{limit === null ? matches.length : t('countOf', { n: matches.length, max: limit })}</span>
        </h1>
        <div className="row">
          {!picked && matches.length > 0 && (
            <button className="btn btn--small" type="button" onClick={() => setPicked([])}>
              <Icon name="check" /> {t('select')}
            </button>
          )}
          <ImportButton />
          <ExportAllButton />
        </div>
      </div>
      <div className="matches">
        {!picked && (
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
        )}
        {matches.map((m) => (
          <MatchCard key={m.id} match={m} pick={picked ? { checked: ids.includes(m.id), onToggle: () => toggle(m.id) } : undefined} />
        ))}
      </div>
      {picked && (
        <SelectBar
          count={ids.length}
          total={matches.length}
          onAll={(all) => setPicked(all ? matches.map((m) => m.id) : [])}
          onCancel={() => setPicked(null)}
        >
          <button className="btn" type="button" disabled={!ids.length} onClick={() => duplicateMatches(ids) && setPicked(null)}>
            <Icon name="copy" /> {t('duplicate')}
          </button>
          <button
            className="btn"
            type="button"
            disabled={!ids.length}
            onClick={() => {
              exportMatches(chosen)
              setPicked(null)
            }}
          >
            <Icon name="download" /> {t('exportSelected')}
          </button>
          <button className="btn btn--danger" type="button" disabled={!ids.length} onClick={() => void deleteChosen()}>
            <Icon name="trash" /> {t('delete')}
          </button>
        </SelectBar>
      )}
    </>
  )
}
