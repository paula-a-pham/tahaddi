import { useEffect, useRef, useState, type DragEvent } from 'react'
import {
  QUESTION_TYPES,
  StatusBadge,
  canSave,
  createQuestion,
  getMatches,
  isPlayed,
  isQuestionComplete,
  markReady,
  matchIssues,
  matchTitle,
  updateMatch,
  useMatchesStore,
  type Match,
  type Pool,
  type Question,
} from '@/entities/match'
import { useGameStore } from '@/features/run-game'
import { navigate } from '@/shared/router'
import { t } from '@/shared/texts'
import { Icon, showToast } from '@/shared/ui'
import { hasOtherQuestions } from '../model/sources'
import { MatchSettingsCard } from './match-settings'
import { QuestionItem, type DragProps } from './question-item'
import { QuestionPicker } from './question-picker'
import './editor.css'

/** Where to scroll after the next render: a question (and focus its text), or a part of the editor. */
type ScrollTarget = { questionId: string; focus?: boolean; block: ScrollLogicalPosition } | { selector: string } | null

function SaveButton({ match, big, onSave }: { match: Match; big?: boolean; onSave: () => void }) {
  const locked = !canSave(match)
  return (
    <button
      className={`btn btn--gold ${big ? 'btn--big' : ''}`}
      type="button"
      disabled={locked}
      title={locked ? t('saveLocked') : undefined}
      onClick={onSave}
    >
      <Icon name="check" /> {t('saveMatch')}
    </button>
  )
}

/** The match editor: the questions, the tie-break questions, what is missing, and saving. */
export function EditorPage({ id }: { id: string }) {
  const match = useMatchesStore((s) => s.matches.find((m) => m.id === id))
  const [openId, setOpenId] = useState<string | null>(null)
  const [backupOpen, setBackupOpen] = useState(false)
  const scrollTarget = useRef<ScrollTarget>(null)
  const setScrollTo = (target: ScrollTarget) => (scrollTarget.current = target)
  const [picker, setPicker] = useState<Pool | null>(null)
  const [drag, setDrag] = useState<{ pool: Pool; from: number } | null>(null)
  const [handleDown, setHandleDown] = useState<string | null>(null)
  const [dropMark, setDropMark] = useState<{ id: string; after: boolean } | null>(null)

  const gameLog = useGameStore((s) => s.game?.log)
  const missing = !match
  const played = !!match && isPlayed(match)
  useEffect(() => {
    if (missing) navigate({ name: 'home' })
    else if (played) navigate({ name: 'history', id }) // played matches are read-only
  }, [missing, played, id])

  // After a render, scroll to what the last action asked for.
  useEffect(() => {
    const scrollTo = scrollTarget.current
    if (!scrollTo) return
    scrollTarget.current = null
    if ('selector' in scrollTo) {
      document.querySelector(scrollTo.selector)?.scrollIntoView({ block: 'center' })
    } else {
      const item = document.querySelector(`.q-item[data-id="${scrollTo.questionId}"]`)
      item?.scrollIntoView({ block: scrollTo.block })
      if (scrollTo.focus) item?.querySelector<HTMLElement>('[data-question-text]')?.focus()
    }
  })

  if (!match || played) return null

  const change = (fn: (m: Match) => void) => updateMatch(id, fn)
  const isInBackup = (qid: string | null) => !!qid && match.backup.some((q) => q.id === qid)
  const showBackup = backupOpen || isInBackup(openId)

  const openQuestion = (qid: string, focus = false) => {
    setOpenId(qid)
    setScrollTo({ questionId: qid, focus, block: 'center' })
  }

  const addQuestion = (pool: Pool, type: Question['type']) => {
    const q = createQuestion(type)
    change((m) => m[pool].push(q))
    openQuestion(q.id, true) // the new question opens, all others collapse
  }

  const save = () => {
    if (markReady(id)) {
      showToast(t('savedToast'))
      navigate({ name: 'home' })
      return
    }
    showToast(t('fixFirst'))
    const bad = [...match.main, ...match.backup].find((q) => !isQuestionComplete(q))
    if (bad) openQuestion(bad.id)
    else setScrollTo({ selector: '#problems' })
  }

  const dragProps = (pool: Pool, q: Question, i: number): DragProps => ({
    draggable: handleDown === q.id || (drag?.pool === pool && drag.from === i),
    dragging: drag?.pool === pool && drag.from === i,
    dropMark: dropMark?.id === q.id ? (dropMark.after ? 'after' : 'before') : null,
    onHandleDown: () => setHandleDown(q.id),
    onDragStart: (e: DragEvent) => {
      if (handleDown !== q.id) return e.preventDefault()
      setDrag({ pool, from: i })
      e.dataTransfer.effectAllowed = 'move'
      e.dataTransfer.setData('text/plain', q.id)
    },
    onDragOver: (e: DragEvent) => {
      if (!drag || drag.pool !== pool) return
      e.preventDefault()
      const r = e.currentTarget.getBoundingClientRect()
      const after = e.clientY > r.top + r.height / 2
      if (dropMark?.id !== q.id || dropMark.after !== after) setDropMark({ id: q.id, after })
    },
    onDrop: (e: DragEvent) => {
      if (!drag || drag.pool !== pool) return
      e.preventDefault()
      let to = i + (dropMark?.after ? 1 : 0)
      if (to > drag.from) to -= 1
      if (to !== drag.from) {
        const from = drag.from
        change((m) => m[pool].splice(to, 0, m[pool].splice(from, 1)[0]))
      }
      setDrag(null)
      setDropMark(null)
      setHandleDown(null)
    },
    onDragEnd: () => {
      setDrag(null)
      setDropMark(null)
      setHandleDown(null)
    },
  })

  const questionList = (pool: Pool) => (
    <div className="q-list" onMouseUp={() => !drag && setHandleDown(null)}>
      {match[pool].map((q, i) => (
        <QuestionItem
          key={q.id}
          question={q}
          index={i}
          pool={pool}
          total={match[pool].length}
          open={openId === q.id}
          onToggle={() => {
            setOpenId(openId === q.id ? null : q.id)
            setScrollTo({ questionId: q.id, block: 'nearest' })
          }}
          onChange={(fn) => change((m) => fn(m[pool][i]))}
          onMove={(dir) => {
            const to = i + dir
            if (to < 0 || to >= match[pool].length) return
            change((m) => m[pool].splice(to, 0, m[pool].splice(i, 1)[0]))
            setScrollTo({ questionId: q.id, block: 'nearest' })
          }}
          onDelete={() => {
            if (q.text.trim() && !confirm(t('confirmDeleteQ'))) return
            change((m) => m[pool].splice(i, 1))
            setOpenId(null)
          }}
          drag={dragProps(pool, q, i)}
        />
      ))}
    </div>
  )

  const addRow = (pool: Pool) => (
    <div className={`add-row add-row--${pool}`}>
      <span className="add-row__label">
        <Icon name="plus" /> {t(pool === 'main' ? 'addQuestion' : 'addBackup')}
      </span>
      <div className="add-row__types">
        {QUESTION_TYPES.map((type) => (
          <button key={type} className="btn" type="button" onClick={() => addQuestion(pool, type)}>
            {t(`type_${type}`)}
          </button>
        ))}
      </div>
      <button
        className="btn add-row__import"
        type="button"
        onClick={() => (hasOtherQuestions(getMatches(), id) ? setPicker(pool) : showToast(t('pickerEmpty')))}
      >
        <Icon name="copy" /> {t('pickerOpen')}
      </button>
    </div>
  )

  const issues = matchIssues(match)
  const saveButton = (big?: boolean) => <SaveButton match={match} big={big} onSave={save} />

  return (
    <>
      <div className="editor-bar">
        <button className="btn btn--ghost" type="button" onClick={() => navigate({ name: 'home' })}>
          → {t('back')}
        </button>
        <h1>{matchTitle(match)}</h1>
        <StatusBadge match={match} />
        <span className="spacer" />
        <span className="muted small hide-narrow">{t('autoSaveNote')}</span>
        {saveButton()}
      </div>

      <MatchSettingsCard match={match} />

      <section className="card">
        <div className="card__head">
          <h2>
            {t('mainQuestions')} <span className="count">{match.main.length}</span>
          </h2>
          <span className="muted small">{t('evenRule', { n: t(`teamsOption_${match.teamCount as 2 | 3 | 4}`) })}</span>
        </div>
        {match.main.length ? questionList('main') : <p className="q-empty">{t('noQuestions')}</p>}
        {addRow('main')}
      </section>

      {/* Tie-break questions: a separate, clearly marked panel, closed by default. */}
      <section className={`card card--backup ${showBackup ? 'is-open' : ''}`}>
        <button
          className="backup-toggle"
          type="button"
          aria-expanded={showBackup}
          onClick={() => {
            setBackupOpen(!showBackup)
            if (showBackup && isInBackup(openId)) setOpenId(null)
          }}
        >
          <span className="backup-toggle__icon">
            <Icon name="star" />
          </span>
          <span className="backup-toggle__text">
            <strong>
              {t('backupQuestions')} <span className="count count--gold">{match.backup.length}</span>
            </strong>
            <small>{t('backupInfo')}</small>
          </span>
          <span className="q-chevron">
            <Icon name="chevron" />
          </span>
        </button>
        {showBackup && (
          <>
            {match.backup.length > 0 && questionList('backup')}
            {addRow('backup')}
          </>
        )}
      </section>

      <div id="problems">
        {issues.length > 0 && (
          <section className="card card--warn">
            <div className="card__head">
              <h2>
                {t('problems')} <span className="count count--warn">{issues.length}</span>
              </h2>
            </div>
            <ul className="issues">
              {issues.map((x, i) => (
                <li key={i}>
                  {x.questionId ? (
                    <button className="issue" type="button" onClick={() => openQuestion(x.questionId!, true)}>
                      {x.text}
                      <span className="issue__go">{t('goTo')}</span>
                    </button>
                  ) : x.goto === 'backup' ? (
                    <button
                      className="issue"
                      type="button"
                      onClick={() => {
                        setBackupOpen(true)
                        setScrollTo({ selector: '.card--backup' })
                      }}
                    >
                      {x.text}
                      <span className="issue__go">{t('goTo')}</span>
                    </button>
                  ) : x.goto === 'teams' ? (
                    <button
                      className="issue"
                      type="button"
                      onClick={() => {
                        const box = document.querySelector('.team-count--settings')
                        box?.scrollIntoView({ block: 'center' })
                        box?.querySelector<HTMLElement>('.seg.is-on')?.focus()
                      }}
                    >
                      {x.text}
                      <span className="issue__go">{t('goToTeams')}</span>
                    </button>
                  ) : (
                    <span className="issue">{x.text}</span>
                  )}
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>

      <section className="card editor-foot">
        <div className="editor-foot__info">
          <p className="editor-foot__summary">{t('summary', { a: match.main.length, b: match.backup.length })}</p>
          {issues.length ? (
            <p className="note note--muted">{t('saveLocked')}</p>
          ) : (
            <p className="note note--ok">
              <Icon name="check" /> {match.status === 'ready' ? t('readyNote') : t('draftNote')}
            </p>
          )}
        </div>
        {saveButton(true)}
      </section>

      {picker && (
        <QuestionPicker
          matchId={id}
          pool={picker}
          extraPlayed={gameLog}
          onClose={() => setPicker(null)}
          onAdded={(ids) => {
            setOpenId(null)
            if (picker === 'backup') setBackupOpen(true)
            setScrollTo({ questionId: ids[0], block: 'center' })
          }}
        />
      )}
    </>
  )
}
