import { HELP_KINDS, helpInfo, updateMatch, type Match } from '@/entities/match'
import { t } from '@/shared/texts'
import { Icon } from '@/shared/ui'

/** Which of the 4 helps this match gives each team. */
export function HelpsEditor({ match }: { match: Match }) {
  const toggle = (kind: (typeof HELP_KINDS)[number]) =>
    updateMatch(match.id, (m) => {
      const on = new Set(m.helps)
      if (on.has(kind)) on.delete(kind)
      else on.add(kind)
      m.helps = HELP_KINDS.filter((k) => on.has(k))
    })
  return (
    <div className="helps-editor">
      <span className="team-count__label" id="helps-label">
        {t('helps')}
      </span>
      <div className="helps-editor__options" role="group" aria-labelledby="helps-label">
        {HELP_KINDS.map(helpInfo).map((h) => {
          const on = match.helps.includes(h.id)
          return (
            <button key={h.id} type="button" className={`seg help-toggle ${on ? 'is-on' : ''}`} aria-pressed={on} onClick={() => toggle(h.id)}>
              <Icon name={h.icon} /> {h.name}
            </button>
          )
        })}
      </div>
      <span className="muted small">{match.helps.length ? t('helpsNote') : t('noHelps')}</span>
    </div>
  )
}
