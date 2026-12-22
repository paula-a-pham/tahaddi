import type { ReactNode } from 'react'
import { t } from '@/shared/texts'

interface SelectBarProps {
  /** How many are chosen, out of how many. */
  count: number
  total: number
  onAll: (all: boolean) => void
  onCancel: () => void
  /** The actions on the chosen ones. */
  children: ReactNode
}

/** Choosing many at once: select all, how many are chosen, the actions and cancel. It stays at the bottom of the screen while the list scrolls. */
export function SelectBar({ count, total, onAll, onCancel, children }: SelectBarProps) {
  return (
    <div className="select-bar" role="group" aria-label={t('select')}>
      <label className="select-bar__all">
        <input type="checkbox" checked={total > 0 && count === total} onChange={(e) => onAll(e.target.checked)} /> {t('selectAll')}
      </label>
      <span className="select-bar__count" aria-live="polite">
        {t('selectedCount', { n: count })}
      </span>
      <span className="select-bar__actions">
        {children}
        <button className="btn btn--ghost" type="button" onClick={onCancel}>
          {t('cancel')}
        </button>
      </span>
    </div>
  )
}
