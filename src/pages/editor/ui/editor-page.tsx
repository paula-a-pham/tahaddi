import { useEffect, useRef, useState, type DragEvent, type PointerEvent as ReactPointerEvent } from 'react'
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
  type TeamCount,
} from '@/entities/match'
import { useGameStore } from '@/features/run-game'
import { navigate } from '@/shared/router'
import { t } from '@/shared/texts'
import { Icon, SelectBar, askConfirm, showToast } from '@/shared/ui'
import { hasOtherQuestions } from '../model/sources'
import { MatchSettingsCard, TieSettings } from './match-settings'
import { QuestionItem, type DragProps } from './question-item'
import { QuestionPicker } from './question-picker'
import './editor.css'

/** Where to scroll after the next render: a question (and focus its text), or a part of the editor. */
type ScrollTarget = { questionId: string; focus?: boolean; block: ScrollLogicalPosition } | { selector: string } | null

/** Saving: one button, in the top bar that stays in view while scrolling. */
function SaveButton({ match, onSave }: { match: Match; onSave: () => void }) {
  const locked = !canSave(match)
  return (
    <button
      className="btn btn--gold editor-save"
      type="button"
      disabled={locked}
      title={locked ? t('saveLocked') : undefined}
      aria-label={t('saveMatch')}
      onClick={onSave}
    >
      {/* phones show the short word, so the top bar fits on one line */}
      <Icon name="check" /> <span className="wide-only">{t('saveMatch')}</span>
      <span className="narrow-only">{t('save')}</span>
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
  /** Choosing questions to delete at once: in one list at a time. */
  const [picking, setPicking] = useState<{ pool: Pool; ids: string[] } | null>(null)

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

  const startPicking = (pool: Pool) => {
    setOpenId(null)
    setPicking({ pool, ids: [] })
  }

  const togglePick = (qid: string) =>
    setPicking((p) => p && { ...p, ids: p.ids.includes(qid) ? p.ids.filter((x) => x !== qid) : [...p.ids, qid] })

  /** The chosen questions that are still in the list. */
  const pickedIn = (pool: Pool) => (picking?.pool === pool ? match[pool].filter((q) => picking.ids.includes(q.id)) : [])

  const deletePicked = async (pool: Pool) => {
    const gone = new Set(pickedIn(pool).map((q) => q.id))
    if (!gone.size) return
    const withText = match[pool].some((q) => gone.has(q.id) && q.text.trim())
    if (withText && !(await askConfirm({ title: t('confirmDeleteQsTitle'), text: t('confirmDeleteQs', { n: gone.size }), yes: t('delete') })))
      return
    change((m) => (m[pool] = m[pool].filter((q) => !gone.has(q.id))))
    setPicking(null)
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

  /** Touch screens: hold the handle and slide the question to its new place (the browser's drag and drop needs a mouse). */
  const startTouchDrag = (pool: Pool, from: number, e: ReactPointerEvent) => {
    e.preventDefault()
    const handle = e.currentTarget as HTMLElement
    try {
      handle.setPointerCapture(e.pointerId)
    } catch {
      // not a live pointer (tests); the moves still reach the handle
    }
    setDrag({ pool, from })
    let mark: { index: number; after: boolean } | null = null
    let y = e.clientY
    let speed = 0
    let frame = 0
    const update = () => {
      const rows = [...document.querySelectorAll<HTMLElement>(`.q-list[data-pool="${pool}"] > .q-item`)]
      let index = rows.findIndex((r) => y < r.getBoundingClientRect().bottom)
      let after = true
      if (index === -1) index = rows.length - 1
      else {
        const r = rows[index].getBoundingClientRect()
        after = y > r.top + r.height / 2
      }
      if (index < 0 || (mark?.index === index && mark.after === after)) return
      mark = { index, after }
      setDropMark({ id: rows[index].dataset.id ?? '', after })
    }
    // Near the top or bottom of the screen, the page scrolls so far questions can be reached.
    const scroll = () => {
      window.scrollBy(0, speed)
      update()
      frame = speed ? requestAnimationFrame(scroll) : 0
    }
    const move = (ev: PointerEvent) => {
      y = ev.clientY
      speed = y < 150 ? -10 : y > window.innerHeight - 60 ? 10 : 0
      if (speed && !frame) frame = requestAnimationFrame(scroll)
      update()
    }
    const end = (ev: PointerEvent) => {
      handle.removeEventListener('pointermove', move)
      handle.removeEventListener('pointerup', end)
      handle.removeEventListener('pointercancel', end)
      speed = 0
      cancelAnimationFrame(frame)
      if (ev.type === 'pointerup' && mark) {
        let to = mark.index + (mark.after ? 1 : 0)
        if (to > from) to -= 1
        if (to !== from) change((m) => m[pool].splice(to, 0, m[pool].splice(from, 1)[0]))
      }
      setDrag(null)
      setDropMark(null)
    }
    handle.addEventListener('pointermove', move)
    handle.addEventListener('pointerup', end)
    handle.addEventListener('pointercancel', end)
  }

  const dragProps = (pool: Pool, q: Question, i: number): DragProps => ({
    draggable: handleDown === q.id || (drag?.pool === pool && drag.from === i),
    dragging: drag?.pool === pool && drag.from === i,
    dropMark: dropMark?.id === q.id ? (dropMark.after ? 'after' : 'before') : null,
    onHandleDown: () => setHandleDown(q.id),
    onTouchDrag: (e) => startTouchDrag(pool, i, e),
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

  /** "Select" above a list (hidden while choosing in it). */
  const pickTools = (pool: Pool) =>
    picking?.pool === pool ? null : (
      <div className="q-tools">
        <button className="btn btn--small" type="button" onClick={() => startPicking(pool)}>
          <Icon name="check" /> {t('select')}
        </button>
      </div>
    )

  /** While choosing: select all and delete, in the editor's top bar so it stays in view. */
  const pickBar = (pool: Pool) => {
    const count = pickedIn(pool).length
    return (
      <SelectBar
        count={count}
        total={match[pool].length}
        onAll={(all) => setPicking({ pool, ids: all ? match[pool].map((q) => q.id) : [] })}
        onCancel={() => setPicking(null)}
      >
        <button className="btn btn--danger" type="button" disabled={!count} onClick={() => void deletePicked(pool)}>
          <Icon name="trash" /> {t('delete')}
        </button>
      </SelectBar>
    )
  }

  const questionList = (pool: Pool) => (
    <div className="q-list" data-pool={pool} onMouseUp={() => !drag && setHandleDown(null)}>
      {match[pool].map((q, i) => (
        <QuestionItem
          key={q.id}
          question={q}
          index={i}
          pool={pool}
          open={openId === q.id}
          onToggle={() => {
            setOpenId(openId === q.id ? null : q.id)
            setScrollTo({ questionId: q.id, block: 'nearest' })
          }}
          onChange={(fn) => change((m) => fn(m[pool][i]))}
          onDelete={async () => {
            if (q.text.trim() && !(await askConfirm({ title: t('confirmDeleteQTitle'), text: t('confirmDeleteQ'), yes: t('delete') }))) return
            change((m) => m[pool].splice(i, 1))
            setOpenId(null)
          }}
          drag={dragProps(pool, q, i)}
          pick={picking?.pool === pool ? { checked: picking.ids.includes(q.id), onToggle: () => togglePick(q.id) } : undefined}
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

  return (
    <>
      <div className={`editor-bar editor-bar--edit ${picking ? 'is-picking' : ''}`}>
        <button className="btn btn--ghost editor-back" type="button" aria-label={t('back')} onClick={() => navigate({ name: 'home' })}>
          <span aria-hidden="true">→</span> <span className="wide-only">{t('back')}</span>
        </button>
        <h1>{matchTitle(match)}</h1>
        <StatusBadge match={match} />
        <span className="spacer" />
        <SaveButton match={match} onSave={save} />
        {picking && pickBar(picking.pool)}
      </div>

      <MatchSettingsCard match={match} />

      <section className="card">
        <div className="card__head">
          <h2>
            {t('mainQuestions')} <span className="count">{match.main.length}</span>
          </h2>
          <span className="muted small">{t('evenRule', { n: t(`teamsOption_${match.teamCount as TeamCount}`) })}</span>
        </div>
        {match.main.length > 0 && pickTools('main')}
        {match.main.length ? questionList('main') : <p className="q-empty">{t('noQuestions')}</p>}
        {picking?.pool !== 'main' && addRow('main')}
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
            if (showBackup && picking?.pool === 'backup') setPicking(null)
          }}
        >
          <span className="backup-toggle__icon">
            <Icon name="star" />
          </span>
          <span className="backup-toggle__text">
            <strong>
              {t('backupQuestions')} <span className="count count--gold">{match.backup.length}</span>
            </strong>
          </span>
          <span className="q-chevron">
            <Icon name="chevron" />
          </span>
        </button>
        {showBackup && (
          <>
            <TieSettings match={match} />
            {match.backup.length > 0 && pickTools('backup')}
            {match.backup.length > 0 && questionList('backup')}
            {picking?.pool !== 'backup' && addRow('backup')}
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
