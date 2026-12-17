import { useState } from 'react'
import { MAX_SETTING, MAX_TIME, MIN_TIME, TEAM_COUNTS, TIME_SETTINGS, updateMatch, type Match, type MatchSettings } from '@/entities/match'
import { t, type TextKey } from '@/shared/texts'
import { HelpsEditor } from './helps-editor'
import './match-settings.css'

type SettingKey = keyof MatchSettings
/** The match's own settings; the tie-break's are in its section. */
const MATCH_KEYS: SettingKey[] = ['questionTime', 'helpTime', 'points', 'helpPoints']
const TIE_KEYS: SettingKey[] = ['tieTime', 'tiePoints']

const isTime = (key: SettingKey) => (TIME_SETTINGS as readonly SettingKey[]).includes(key)
/** Times: 15–120 seconds. Points: up to 3600; a correct answer is worth at least 1 (with a help it may be 0). */
const minOf = (key: SettingKey) => (isTime(key) ? MIN_TIME : key === 'helpPoints' ? 0 : 1)
const maxOf = (key: SettingKey) => (isTime(key) ? MAX_TIME : MAX_SETTING)

/** A number field that saves when you leave it or press Enter. A value out of range becomes the nearest allowed one. */
function SettingField({ match, name, label }: { match: Match; name: SettingKey; label?: TextKey }) {
  const saved = match.settings[name]
  const [draft, setDraft] = useState<string | null>(null)
  const commit = () => {
    if (draft === null) return
    const v = parseInt(draft, 10)
    if (!Number.isNaN(v)) {
      const next = Math.min(maxOf(name), Math.max(minOf(name), v))
      if (next !== saved) updateMatch(match.id, (m) => (m.settings[name] = next))
    }
    setDraft(null)
  }
  return (
    <label className="field field--setting">
      <span>{t(name)}</span>
      <input
        type="number"
        min={minOf(name)}
        max={maxOf(name)}
        inputMode="numeric"
        aria-label={label ? t(label) : undefined}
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
        {MATCH_KEYS.map((k) => (
          <SettingField key={k} match={match} name={k} />
        ))}
      </div>
      <HelpsEditor match={match} />
    </section>
  )
}

/** The tie-break's own settings: question time and points (no helps in the tie-break). */
export function TieSettings({ match }: { match: Match }) {
  return (
    <div className="tie-settings">
      <span className="tie-settings__title">{t('tieSettings')}</span>
      <div className="settings-grid settings-grid--tie">
        {TIE_KEYS.map((k) => (
          <SettingField key={k} match={match} name={k} label={k === 'tieTime' ? 'tieTimeLabel' : 'tiePointsLabel'} />
        ))}
      </div>
    </div>
  )
}
