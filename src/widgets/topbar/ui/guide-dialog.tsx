import { useEffect, useRef, useState } from 'react'
import { useRoute, type Route } from '@/shared/router'
import { GUIDE, t, type GuideSectionId } from '@/shared/texts'
import { Icon, Modal } from '@/shared/ui'
import './guide-dialog.css'

/** The part of the guide for each screen. */
const SECTION_OF: Record<Route['name'], GuideSectionId> = {
  home: 'home',
  editor: 'editor',
  setup: 'setup',
  control: 'control',
  history: 'history',
}

/**
 * The guide: how everything works. It opens at the part for the screen you're on; the row of parts on top stays in
 * view and jumps between them, and only the text below it scrolls.
 */
export function GuideDialog({ onClose }: { onClose: () => void }) {
  const route = useRoute()
  const [active, setActive] = useState<GuideSectionId>(SECTION_OF[route.name])
  const parts = useRef<HTMLDivElement>(null)
  const nav = useRef<HTMLElement>(null)

  const go = (id: GuideSectionId, smooth: boolean) => {
    setActive(id)
    const part = parts.current?.querySelector<HTMLElement>(`#guide-${id}`)
    // offsetTop counts from the scrolling list itself (it is the positioned parent)
    if (parts.current && part) parts.current.scrollTo({ top: part.offsetTop - 8, behavior: smooth ? 'smooth' : 'auto' })
  }
  useEffect(() => {
    go(SECTION_OF[route.name], false)
  }, [route.name])
  // The highlighted part stays visible in the row (it scrolls sideways on phones).
  useEffect(() => {
    nav.current?.querySelector('[aria-current="true"]')?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
  }, [active])

  return (
    <Modal
      title={t('guide')}
      icon="info"
      className="modal--guide"
      closeLabel={t('done')}
      onClose={onClose}
      footer={
        <button className="btn btn--gold" type="button" onClick={onClose}>
          <Icon name="check" /> {t('done')}
        </button>
      }
    >
      <nav ref={nav} className="guide__nav" aria-label={t('guideSections')}>
        {GUIDE.map((s) => (
          <button
            key={s.id}
            className={`seg ${s.id === active ? 'is-on' : ''}`}
            type="button"
            aria-current={s.id === active ? 'true' : undefined}
            onClick={() => go(s.id, true)}
          >
            {s.title}
          </button>
        ))}
      </nav>
      <div ref={parts} className="guide__parts" tabIndex={0} aria-label={t('guide')}>
        {GUIDE.map((s) => (
          <section key={s.id} id={`guide-${s.id}`} className="guide__part" aria-labelledby={`guide-${s.id}-title`}>
            <h3 id={`guide-${s.id}-title`}>{s.title}</h3>
            <ul>
              {s.points.map((p) => (
                <li key={p}>{p}</li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </Modal>
  )
}
