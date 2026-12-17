import { useState } from 'react'
import { MAX_SETTING, MAX_TIME, MIN_TIME, TEAM_COUNTS, TIME_SETTINGS, updateMatch, type Match, type MatchSettings } from '@/entities/match'
import { t, type TextKey } from '@/shared/texts'
import { Icon } from '@/shared/ui'
import { HelpsEditor } from './helps-editor'
import './match-settings.css'

type SettingKey = keyof MatchSettings

const isTime = (key: SettingKey) => (TIME_SETTINGS as readonly SettingKey[]).includes(key)
/** Times: 15–120 seconds. Points: up to 3600; a correct answer is worth at least 1 (with a help it may be 0). */
const minOf = (key: SettingKey) => (isTime(key) ? MIN_TIME : key === 'helpPoints' ? 0 : 1)
const maxOf = (key: SettingKey) => (isTime(key) ? MAX_TIME : MAX_SETTING)

/** A number field that saves when you leave it or press Enter. A value out of range becomes the nearest allowed one. */
/** `text`: the label shown (default: the setting's full name); `label`: the name read out (default: the full name). */
function SettingField({ match, name, text, label }: { match: Match; name: SettingKey; text?: TextKey; label?: TextKey }) {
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
      <span>{t(text ?? name)}</span>
      <input
        type="number"
        min={minOf(name)}
        max={maxOf(name)}
        inputMode="numeric"
        aria-label={text || label ? t(label ?? name) : undefined}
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
      <div className="set-groups">
        <div className="set-group">
          <span className="set-group__title" id="teams-title">
            <Icon name="person" /> {t('teamCount')}
          </span>
          <div className="team-count team-count--settings" role="group" aria-labelledby="teams-title">
            {TEAM_COUNTS.map((n) => (
              <button
                key={n}
                className={`seg ${n === match.teamCount ? 'is-on' : ''}`}
                type="button"
                aria-pressed={n === match.teamCount}
                onClick={() => n !== match.teamCount && updateMatch(match.id, (m) => (m.teamCount = n))}
              >
                {n}
              </button>
            ))}
          </div>
        </div>
        <div className="set-group">
          <span className="set-group__title">
            <Icon name="timer" /> {t('groupTime')}
          </span>
          <div className="set-group__fields">
            <SettingField match={match} name="questionTime" text="short_questionTime" />
            <SettingField match={match} name="helpTime" text="short_helpTime" />
          </div>
        </div>
        <div className="set-group">
          <span className="set-group__title">
            <Icon name="star" /> {t('groupPoints')}
          </span>
          <div className="set-group__fields">
            <SettingField match={match} name="points" text="short_points" />
            <SettingField match={match} name="helpPoints" text="short_helpPoints" />
          </div>
        </div>
        <div className="set-group set-group--wide">
          <HelpsEditor match={match} />
        </div>
      </div>
    </section>
  )
}

/** The tie-break's own settings, in the same boxes as the match's: question time and points (no helps in the tie-break). */
export function TieSettings({ match }: { match: Match }) {
  return (
    <div className="tie-settings">
      <span className="tie-settings__title">{t('tieSettings')}</span>
      <div className="set-groups set-groups--tie">
        <div className="set-group">
          <span className="set-group__title">
            <Icon name="timer" /> {t('groupTime')}
          </span>
          <SettingField match={match} name="tieTime" text="short_questionTime" label="tieTimeLabel" />
        </div>
        <div className="set-group">
          <span className="set-group__title">
            <Icon name="star" /> {t('groupPoints')}
          </span>
          <SettingField match={match} name="tiePoints" text="short_points" label="tiePointsLabel" />
        </div>
      </div>
    </div>
  )
}
