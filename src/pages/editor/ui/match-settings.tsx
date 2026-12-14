import { useState } from 'react'
import { DEFAULT_SETTINGS, MAX_SETTING, TEAM_COUNTS, updateMatch, type Match, type MatchSettings } from '@/entities/match'
import { t } from '@/shared/texts'
import { HelpsEditor } from './helps-editor'
import './match-settings.css'

type SettingKey = keyof MatchSettings
const SETTING_KEYS = Object.keys(DEFAULT_SETTINGS) as SettingKey[]
/** The question time and the points can't be 0. */
const minOf = (key: SettingKey) => (key === 'questionTime' || key === 'points' ? 1 : 0)

/** A number field that saves when you leave it or press Enter; a value out of range goes back to the saved one. */
function SettingField({ match, name }: { match: Match; name: SettingKey }) {
  const saved = match.settings[name]
  const [draft, setDraft] = useState<string | null>(null)
  const commit = () => {
    if (draft === null) return
    const v = parseInt(draft, 10)
    if (!Number.isNaN(v) && v >= minOf(name) && Math.min(v, MAX_SETTING) !== saved) {
      updateMatch(match.id, (m) => (m.settings[name] = Math.min(v, MAX_SETTING)))
    }
    setDraft(null)
  }
  return (
    <label className="field field--setting">
      <span>{t(name)}</span>
      <input
        type="number"
        min={minOf(name)}
        max={MAX_SETTING}
        inputMode="numeric"
        value={draft ?? String(saved)}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => e.key === 'Enter' && commit()}
      />
    </label>
  )
}

/** The match settings: number of teams, times, points, and helps. */
export function MatchSettingsCard({ match }: { match: Match }) {
  return (
    <section className="card">
      <div className="card__head">
        <h2>{t('settings')}</h2>
      </div>
      <div className="team-count team-count--settings" role="group" aria-label={t('teamCount')}>
        <span className="team-count__label">{t('teamCount')}</span>
        {TEAM_COUNTS.map((n) => (
          <button
            key={n}
            className={`seg ${n === match.teamCount ? 'is-on' : ''}`}
            type="button"
            aria-pressed={n === match.teamCount}
            onClick={() => n !== match.teamCount && updateMatch(match.id, (m) => (m.teamCount = n))}
          >
            {t(`teamsOption_${n}`)}
          </button>
        ))}
      </div>
      <div className="settings-grid">
        {SETTING_KEYS.map((k) => (
          <SettingField key={k} match={match} name={k} />
        ))}
      </div>
      <HelpsEditor match={match} />
    </section>
  )
}
