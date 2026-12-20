import { useEffect, useState } from 'react'
import {
  HELP_KINDS,
  ResultMini,
  StatusBadge,
  choiceLetter,
  duplicateMatch,
  helpInfo,
  isJudged,
  isPlayed,
  matchTitle,
  questionLabel,
  useMatchesStore,
  type LogEntry,
  type QuestionLog,
} from '@/entities/match'
import { ExportMatchButton } from '@/features/import-export'
import { formatDate } from '@/shared/lib'
import { navigate } from '@/shared/router'
import { t } from '@/shared/texts'
import { Icon, showToast } from '@/shared/ui'
import './history.css'

const choicesOf = (x: QuestionLog) => (x.type === 'tf' ? [t('true'), t('false')] : x.choices ?? [])
const choiceText = (x: QuestionLog, i: number | null) =>
  i === null || choicesOf(x)[i] == null ? null : (x.type === 'tf' ? '' : `${choiceLetter(i)}) `) + choicesOf(x)[i]

/** What the team answered, as text. */
function answerText(x: QuestionLog) {
  if (x.outcome === 'timeout') return t('noAnswer')
  if (isJudged(x.type)) return t('judged')
  return choiceText(x, x.selected) ?? '—'
}

const correctText = (x: QuestionLog) => (isJudged(x.type) ? x.model : choiceText(x, x.answer) ?? '')

function Entry({ x }: { x: LogEntry }) {
  if (x.kind === 'adjust') {
    return (
      <li className="h-item h-item--adjust">
        <span>{t('pointsAdjust')}</span>
        <bdi dir="ltr" className="h-pts">
          {x.delta > 0 ? '+' : '−'}
          {Math.abs(x.delta)}
        </bdi>
      </li>
    )
  }
  const good = x.outcome === 'correct'
  const correct = correctText(x)
  const used = (x.helpsUsed ?? []).filter((k) => HELP_KINDS.includes(k)).map(helpInfo)
  return (
    <li className={`h-item h-item--${good ? 'good' : 'bad'}`}>
      <div className="h-item__head">
        <span className="badge">
          {questionLabel(x.pool, x.index)} · {t(`type_${x.type}`)}
        </span>
        <span className={`h-outcome h-outcome--${good ? 'good' : 'bad'}`}>
          {good ? <Icon name="check" /> : '✕'} {t(`outcome_${x.outcome}`)}
          {good && (
            <>
              {' '}
              <bdi dir="ltr">+{x.points}</bdi>
            </>
          )}
        </span>
      </div>
      <p className="h-item__text" dir="auto">
        {x.text}
      </p>
      <dl className="h-item__facts">
        <div>
          <dt>{t('teamAnswerWas')}</dt>
          <dd dir="auto">{answerText(x)}</dd>
        </div>
        {correct && (
          <div>
            <dt>{t('correctAnswer')}</dt>
            <dd dir="auto">{correct}</dd>
          </div>
        )}
        {x.correction && (
          <div>
            <dt>{t('correction')}</dt>
            <dd dir="auto">{x.correction}</dd>
          </div>
        )}
        {used.length > 0 && (
          <div>
            <dt>{t('helps')}</dt>
            <dd>
              {used.map((h) => (
                <span key={h.id} className="h-help">
                  <Icon name={h.icon} /> <span dir="auto">{h.name}</span>
                </span>
              ))}
            </dd>
          </div>
        )}
      </dl>
    </li>
  )
}

/** A played match, read-only: the result, then one collapsible panel per team with the questions it answered. */
export function HistoryPage({ id }: { id: string }) {
  const match = useMatchesStore((s) => s.matches.find((m) => m.id === id))
  const [openTeams, setOpenTeams] = useState<number[]>([])
  const show = !!match && isPlayed(match)
  useEffect(() => {
    if (!show) navigate({ name: 'home' })
  }, [show])
  if (!match?.lastResult) return null

  const r = match.lastResult
  const log = match.log
  const copy = () => {
    const c = duplicateMatch(match.id)
    if (!c) return
    showToast(t('copiedToast', { name: matchTitle(c) }))
    navigate({ name: 'editor', id: c.id })
  }

  return (
    <>
      <div className="editor-bar editor-bar--history">
        <button className="btn btn--ghost h-back" type="button" aria-label={t('back')} onClick={() => navigate({ name: 'home' })}>
          <span aria-hidden="true">→</span> <span className="btn__label">{t('back')}</span>
        </button>
        <h1>{matchTitle(match)}</h1>
        <StatusBadge match={match} />
        <span className="spacer" />
        <ExportMatchButton match={match} withText />
        <button className="btn btn--gold" type="button" aria-label={t('copyToEdit')} onClick={copy}>
          <Icon name="copy" /> <span className="btn__label">{t('copyToEdit')}</span>
        </button>
      </div>

      <section className="card h-result">
        <div className="h-result__title">
          <Icon name="trophy" />{' '}
          {r.winner === 'draw' ? (
            t('draw')
          ) : (
            <>
              {t('winner')}: <span dir="auto">{r.teams[r.winner]}</span>
            </>
          )}
        </div>
        <ResultMini result={r} />
        <p className="muted small">{t('playedAt', { d: formatDate(r.at) })}</p>
      </section>

      {!log ? (
        <section className="card">
          <p className="note note--muted">{t('noHistory')}</p>
        </section>
      ) : !log.length ? (
        <section className="card">
          <p className="note note--muted">{t('noLog')}</p>
        </section>
      ) : (
        <div className="h-teams">
          {r.teams.map((name, i) => {
            const entries = log.filter((x) => x.team === i)
            const answered = entries.filter((x): x is QuestionLog => x.kind !== 'adjust')
            const right = answered.filter((x) => x.outcome === 'correct').length
            const open = openTeams.includes(i)
            return (
              <section key={i} className={`card h-team h-team--${i} ${r.winner === i ? 'is-winner' : ''} ${open ? 'is-open' : ''}`}>
                <button
                  className="h-team__head"
                  type="button"
                  aria-expanded={open}
                  onClick={() => setOpenTeams(open ? openTeams.filter((x) => x !== i) : [...openTeams, i])}
                >
                  <span className="h-team__score">{r.scores[i]}</span>
                  <span className="h-team__info">
                    <strong className="h-team__name" dir="auto">
                      {name}
                    </strong>
                    <span className="muted small">{t('teamSummary', { a: right, b: answered.length })}</span>
                  </span>
                  <span className="h-team__toggle">
                    {open ? t('hideQuestions') : t('showQuestions')}
                    <span className="q-chevron">
                      <Icon name="chevron" />
                    </span>
                  </span>
                </button>
                {open &&
                  (entries.length ? (
                    <ol className="h-list">
                      {entries.map((x, k) => (
                        <Entry key={k} x={x} />
                      ))}
                    </ol>
                  ) : (
                    <p className="note note--muted">{t('teamNoQuestions')}</p>
                  ))}
              </section>
            )
          })}
        </div>
      )}
    </>
  )
}
