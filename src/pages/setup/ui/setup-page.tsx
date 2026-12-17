import { useEffect, useState } from 'react'
import { canSave, isPlayed, matchTitle, useMatchesStore, type TeamCount } from '@/entities/match'
import { openDisplay, startGame } from '@/features/run-game'
import { navigate } from '@/shared/router'
import { t } from '@/shared/texts'
import { Icon, showToast } from '@/shared/ui'
import './setup.css'

const TEAM_LABELS = ['team1', 'team2', 'team3', 'team4', 'team5', 'team6'] as const

/** Before a match: the team names, then start. */
export function SetupPage({ id }: { id: string }) {
  const match = useMatchesStore((s) => s.matches.find((m) => m.id === id))
  const [names, setNames] = useState<string[]>([])

  const state = !match ? 'missing' : isPlayed(match) ? 'played' : match.status !== 'ready' || !canSave(match) ? 'unready' : 'ok'
  useEffect(() => {
    if (state === 'missing') navigate({ name: 'home' })
    else if (state === 'played') navigate({ name: 'history', id })
    else if (state === 'unready') {
      showToast(t('fixFirst'))
      navigate({ name: 'editor', id })
    }
  }, [state, id])
  if (!match || state !== 'ok') return null

  const n = match.teamCount
  const teamInput = (i: number) => (
    <label key={i} className={`versus__team versus__team--${i}`}>
      <span>{t(TEAM_LABELS[i])}</span>
      <input
        type="text"
        dir="auto"
        placeholder={t('teamPlaceholder')}
        autoFocus={i === 0}
        value={names[i] ?? ''}
        onChange={(e) => {
          const next = [...names]
          next[i] = e.target.value
          setNames(next)
        }}
      />
    </label>
  )

  const start = () => {
    openDisplay()
    if (startGame(id, Array.from({ length: n }, (_, i) => names[i] ?? ''))) navigate({ name: 'control' })
  }

  return (
    <>
      <div className="editor-bar">
        <button className="btn btn--ghost" type="button" onClick={() => navigate({ name: 'home' })}>
          → {t('back')}
        </button>
      </div>
      <section className="setup">
        <div className="setup__icon">
          <Icon name="trophy" />
        </div>
        <h1>{matchTitle(match)}</h1>
        <p className="muted">
          {t('questionsCount', { n: match.main.length })} · {t('backupCount', { n: match.backup.length })} ·{' '}
          {t('timeSummary', { s: match.settings.questionTime })}
        </p>
        <p className="muted setup__teams">{t('setupTeamsNote', { n: t(`teamsOption_${n as TeamCount}`) })}</p>
        <div className={`versus versus--${n}`}>
          {n === 2 ? (
            <>
              {teamInput(0)}
              <span className="versus__vs">VS</span>
              {teamInput(1)}
            </>
          ) : (
            Array.from({ length: n }, (_, i) => teamInput(i))
          )}
        </div>
        <button className="btn btn--gold btn--huge" type="button" onClick={start}>
          <Icon name="play" /> {t('startMatch')}
        </button>
        <p className="muted small setup__help">{t('displayHelp')}</p>
      </section>
    </>
  )
}
