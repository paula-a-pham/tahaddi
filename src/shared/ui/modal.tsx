import { useEffect, useId, useRef, type ReactNode } from 'react'
import { Icon, type IconName } from './icon'

interface ModalProps {
  title: string
  icon?: IconName
  /** Text for the ✕ button (read by screen readers). */
  closeLabel: string
  onClose: () => void
  /** A click outside the box closes it, unless this returns false (for example to keep a selection). */
  canCloseOutside?: () => boolean
  className?: string
  footer: ReactNode
  children: ReactNode
}

/**
 * How many popups are open. The page scrolls again only when the last one closes: popups that close together
 * (for example a question and the popup under it) would otherwise leave it locked.
 */
let openPopups = 0

/** A dialog box over the page: a fixed title bar, the content (the only part that scrolls) and a fixed button bar. Esc and a click outside close it. */
export function Modal({ title, icon, closeLabel, onClose, canCloseOutside, className = '', footer, children }: ModalProps) {
  const titleId = useId()
  const root = useRef<HTMLDivElement>(null)

  // The page behind doesn't scroll while any popup is open.
  useEffect(() => {
    openPopups++
    document.body.style.overflow = 'hidden'
    return () => {
      openPopups--
      if (!openPopups) document.body.style.overflow = ''
    }
  }, [])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      const all = document.querySelectorAll('.modal')
      if (all[all.length - 1] === root.current) onClose() // only the top popup
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [onClose])

  return (
    <div
      ref={root}
      className={`modal ${className}`}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget && (!canCloseOutside || canCloseOutside())) onClose()
      }}
    >
      <div className="modal__box" role="dialog" aria-modal="true" aria-labelledby={titleId}>
        <div className="modal__head">
          <h2 id={titleId}>
            {icon && <Icon name={icon} />} {title}
          </h2>
          <button className="icon-btn icon-btn--small" type="button" onClick={onClose} title={closeLabel} aria-label={closeLabel}>
            ✕
          </button>
        </div>
        <div className="modal__body">{children}</div>
        <div className="modal__foot">{footer}</div>
      </div>
    </div>
  )
}
