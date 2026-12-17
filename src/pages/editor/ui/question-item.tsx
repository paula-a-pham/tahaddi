import type { DragEvent } from 'react'
import { isQuestionComplete, questionLabel, type Pool, type Question } from '@/entities/match'
import { t } from '@/shared/texts'
import { Icon } from '@/shared/ui'
import { QuestionBody } from './question-body'

/** Reordering by drag and drop (mouse only; touch screens use the move buttons). */
export interface DragProps {
  dropMark: 'before' | 'after' | null
  dragging: boolean
  onHandleDown: () => void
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
  total: number
  open: boolean
  onToggle: () => void
  onChange: (change: (q: Question) => void) => void
  onMove: (dir: -1 | 1) => void
  onDelete: () => void
  drag: DragProps
}

/** One question: a short row (number, type, text, ✓ or !, delete, arrow) that opens into the edit form. */
export function QuestionItem({ question: q, index, pool, total, open, onToggle, onChange, onMove, onDelete, drag }: QuestionItemProps) {
  const ok = isQuestionComplete(q)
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
          onClick={(e) => e.stopPropagation()}
        >
          <Icon name="drag" />
        </span>
        <span className="q-num">{index + 1}</span>
        <span className="q-type">{t(`type_${q.type}`)}</span>
        <span className={`q-preview ${q.text.trim() ? '' : 'is-empty'}`} dir="auto">
          {q.text.trim() || t('emptyQuestion')}
        </span>
        <span className={`q-state ${ok ? 'is-ok' : 'is-warn'}`}>{ok ? <Icon name="check" /> : '!'}</span>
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
      {open && <QuestionBody question={q} index={index} total={total} onChange={onChange} onMove={onMove} onDelete={onDelete} />}
    </div>
  )
}
