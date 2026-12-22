import type { DragEvent, PointerEvent } from 'react'
import { isQuestionComplete, questionLabel, type Pool, type Question } from '@/entities/match'
import { t } from '@/shared/texts'
import { Icon } from '@/shared/ui'
import { QuestionBody } from './question-body'

/** Reordering by dragging the handle: the browser's drag and drop with a mouse, a finger on touch screens. */
export interface DragProps {
  dropMark: 'before' | 'after' | null
  dragging: boolean
  onHandleDown: () => void
  onTouchDrag: (e: PointerEvent) => void
  onDragStart: (e: DragEvent) => void
  onDragOver: (e: DragEvent) => void
  onDrop: (e: DragEvent) => void
  onDragEnd: () => void
  draggable: boolean
}

interface QuestionItemProps {
  question: Question
  index: number
  pool: Pool
  open: boolean
  onToggle: () => void
  onChange: (change: (q: Question) => void) => void
  onDelete: () => void
  drag: DragProps
  /** Choosing many at once: a checkbox instead of the handle, and no delete, arrow or edit form. */
  pick?: { checked: boolean; onToggle: () => void }
}

/** Number, type, text, and ✓ or !: the same in the short row and while choosing. */
function Summary({ question: q, index, ok }: { question: Question; index: number; ok: boolean }) {
  return (
    <>
      <span className="q-num">{index + 1}</span>
      <span className="q-type">
        {q.type === 'mcq' ? (
          <>
            {/* phones: the short name, so the first line keeps its icons */}
            <span className="wide-only">{t('type_mcq')}</span>
            <span className="narrow-only">{t('type_mcq_short')}</span>
          </>
        ) : (
          t(`type_${q.type}`)
        )}
      </span>
      <span className={`q-preview ${q.text.trim() ? '' : 'is-empty'}`} dir="auto">
        {q.text.trim() || t('emptyQuestion')}
      </span>
      <span className={`q-state ${ok ? 'is-ok' : 'is-warn'}`}>{ok ? <Icon name="check" /> : '!'}</span>
    </>
  )
}

/** One question: a short row (number, type, text, ✓ or !, delete, arrow) that opens into the edit form. */
export function QuestionItem({ question: q, index, pool, open, onToggle, onChange, onDelete, drag, pick }: QuestionItemProps) {
  const ok = isQuestionComplete(q)
  if (pick) {
    return (
      <div className={`q-item q-item--pick ${pool === 'backup' ? 'q-item--backup' : ''} ${pick.checked ? 'is-picked' : ''}`} data-id={q.id}>
        <div className="q-head">
          <label className="q-row">
            <input
              className="q-pick"
              type="checkbox"
              checked={pick.checked}
              onChange={pick.onToggle}
              aria-label={`${t('selectQuestion')} — ${questionLabel(pool, index)}`}
            />
            <Summary question={q} index={index} ok={ok} />
          </label>
        </div>
      </div>
    )
  }
  const classes = [
    'q-item',
    open && 'is-open',
    pool === 'backup' && 'q-item--backup',
    drag.dragging && 'is-dragging',
    drag.dropMark && `drop-${drag.dropMark}`,
  ]
  return (
    <div
      className={classes.filter(Boolean).join(' ')}
      data-id={q.id}
      draggable={drag.draggable}
      onDragStart={drag.onDragStart}
      onDragOver={drag.onDragOver}
      onDrop={drag.onDrop}
      onDragEnd={drag.onDragEnd}
    >
      <div className="q-head">
      <div
        className="q-row"
        role="button"
        tabIndex={0}
        aria-expanded={open}
        onClick={onToggle}
        onKeyDown={(e) => {
          if (e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ')) {
            e.preventDefault()
            onToggle()
          }
        }}
      >
        <span
          className="drag-handle"
          title={t('dragHint')}
          onMouseDown={drag.onHandleDown}
          onPointerDown={(e) => e.pointerType !== 'mouse' && drag.onTouchDrag(e)}
          onClick={(e) => e.stopPropagation()}
        >
          <Icon name="drag" />
        </span>
        <Summary question={q} index={index} ok={ok} />
      </div>
      {/* Delete without opening the question: between the ✓ / ! and the arrow. */}
      <button
        className="icon-btn icon-btn--small icon-btn--danger q-delete"
        type="button"
        title={t('removeQuestion')}
        aria-label={`${t('removeQuestion')} — ${questionLabel(pool, index)}`}
        onClick={onDelete}
      >
        <Icon name="trash" />
      </button>
      {/* The arrow opens the question too; keyboard users use the row itself. */}
      <span className="q-chevron" aria-hidden="true" onClick={onToggle}>
        <Icon name="chevron" />
      </span>
      </div>
      {open && <QuestionBody question={q} onChange={onChange} />}
    </div>
  )
}
