import { useMemo, useState } from 'react'
import { StatusBadge, getMatches, matchTitle, normalizeQuestion, questionKey, updateMatch, type LogEntry, type Pool } from '@/entities/match'
import { clone, newId, searchText } from '@/shared/lib'
import { t } from '@/shared/texts'
import { Icon, Modal, showToast } from '@/shared/ui'
import { playedKeys, questionsWithText } from '../model/sources'
import './question-picker.css'

interface QuestionPickerProps {
  matchId: string
  pool: Pool
  /** What happened so far in the running match (its questions count as played). */
  extraPlayed?: LogEntry[]
  onClose: () => void
  /** Called with the ids of the added copies. */
  onAdded: (ids: string[]) => void
}

/** Pick questions from other matches. Copies go to the end of the section; the other match never changes. */
export function QuestionPicker({ matchId, pool, extraPlayed, onClose, onAdded }: QuestionPickerProps) {
  const [find, setFind] = useState('')
  // question key → the ref of the copy that was ticked (the same question in two matches counts once)
  const [selected, setSelected] = useState<Record<string, string>>({})
  const [open, setOpen] = useState<Record<string, boolean>>({})

  const all = getMatches()
  const match = all.find((m) => m.id === matchId)
  const have = useMemo(() => new Set([...(match?.main ?? []), ...(match?.backup ?? [])].map(questionKey)), [match])
  const played = useMemo(() => playedKeys(all, extraPlayed), [all, extraPlayed])
  const query = searchText(find)
  const groups = all
    .filter((m) => m.id !== matchId)
    .map((src) => ({ src, list: questionsWithText(src).filter((x) => !query || searchText(x.question.text).includes(query)) }))
    .filter((g) => g.list.length)

  const count = Object.keys(selected).length
  const pick = (key: string, ref: string, on: boolean) =>
    setSelected((s) => {
      const next = { ...s }
      if (!on) delete next[key]
      else if (!next[key]) next[key] = ref
      return next
    })

  const add = () => {
    const picked = all
      .filter((m) => m.id !== matchId)
      .flatMap(questionsWithText)
      .filter((x) => selected[x.key] === x.ref)
      .map((x) => normalizeQuestion({ ...clone(x.question), id: newId() }))
    onClose()
    if (!picked.length) return
    updateMatch(matchId, (m) => {
      m[pool].push(...picked)
    })
    showToast(t('pickerDone', { n: picked.length }))
    onAdded(picked.map((q) => q.id))
  }

  return (
    <Modal
      title={t('pickerTitle')}
      closeLabel={t('cancel')}
      onClose={onClose}
      canCloseOutside={() => count === 0}
      className="modal--picker"
      footer={
        <>
          <button className="btn btn--ghost" type="button" onClick={onClose}>
            {t('cancel')}
          </button>
          <button className="btn btn--gold" type="button" disabled={!count} onClick={add}>
            <Icon name="plus" /> {t('pickerAdd', { n: count })}
          </button>
        </>
      }
    >
      <p className="muted small">{t('pickerInto', { pool: t(pool === 'main' ? 'mainQuestions' : 'backupQuestions') })}</p>
      <input
        type="text"
        autoComplete="off"
        placeholder={t('pickerSearch')}
        aria-label={t('pickerSearch')}
        value={find}
        onChange={(e) => setFind(e.target.value)}
        autoFocus
      />
      <div className="qi-list">
        {!groups.length && <p className="q-empty">{t('pickerNone')}</p>}
        {groups.map(({ src, list }) => {
          const isOpen = !!query || !!open[src.id]
          const free = list.filter((x) => !have.has(x.key))
          const on = free.filter((x) => selected[x.key]).length
          return (
            <section key={src.id} className={`qi-match ${isOpen ? 'is-open' : ''}`}>
              <div className="qi-match__head">
                <input
                  type="checkbox"
                  aria-label={`${t('selectAll')}: ${matchTitle(src)}`}
                  title={t('selectAll')}
                  disabled={!free.length}
                  checked={on > 0 && on === free.length}
                  ref={(el) => {
                    if (el) el.indeterminate = on > 0 && on < free.length
                  }}
                  onChange={(e) => free.forEach((x) => pick(x.key, x.ref, e.target.checked))}
                />
                <button
                  className="qi-match__toggle"
                  type="button"
                  aria-expanded={isOpen}
                  onClick={() => setOpen((o) => ({ ...o, [src.id]: !o[src.id] }))}
                >
                  <strong>{matchTitle(src)}</strong>
                  <span className="count">{list.length}</span>
                  <StatusBadge match={src} />
                  <span className="q-chevron">
                    <Icon name="chevron" />
                  </span>
                </button>
              </div>
              <div className="qi-match__list">
                {list.map((x) => {
                  const dup = have.has(x.key)
                  return (
                    <label key={x.ref} className={`qi-q ${dup ? 'is-dup' : ''}`}>
                      <input
                        type="checkbox"
                        disabled={dup}
                        checked={!!selected[x.key]}
                        onChange={(e) => pick(x.key, x.ref, e.target.checked)}
                      />
                      <span className="q-type">{t(`type_${x.question.type}`)}</span>
                      <span className="qi-q__text" dir="auto">
                        {x.question.text.trim()}
                      </span>
                      {x.pool === 'backup' && <span className="badge badge--gold">{t('tiebreak')}</span>}
                      {dup ? (
                        <span className="badge">{t('pickerHave')}</span>
                      ) : (
                        played.has(x.key) && <span className="badge qi-played">{t('pickerPlayed')}</span>
                      )}
                    </label>
                  )
                })}
              </div>
            </section>
          )
        })}
      </div>
    </Modal>
  )
}

