import { useEffect } from 'react'
import { matchTitle } from '@/entities/match'
import { applyRule, rules, useGameStore, type Game, type Phase } from '@/features/run-game'
import { navigate } from '@/shared/router'
import { t } from '@/shared/texts'
import { askConfirm } from '@/shared/ui'
import { BoardStage, FinishedStage, QuestionStage, ResultStage, RevealStage, TieStage, TimeoutStage } from './stages'
import { TeamPanel } from './team-panel'
import './control.css'

const STAGES: Record<Phase, (props: { game: Game }) => React.ReactNode> = {
  board: BoardStage,
  question: QuestionStage,
  reveal: RevealStage,
  timeout: TimeoutStage,
  result: ResultStage,
  tie: TieStage,
  finished: FinishedStage,
}

/** Keyboard during a match: Space starts/pauses the timer; Enter shows the answer after a timeout, then continues. */
function useShortcuts() {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement).tagName?.toLowerCase()
      if (tag === 'input' || tag === 'textarea' || tag === 'select' || tag === 'button') return
      if (document.querySelector('.modal')) return // keys belong to the open popup
      const g = useGameStore.getState().game
      if (!g) return
      const now = Date.now()
      if ((e.key === ' ' || e.code === 'Space') && g.phase === 'question') {
        e.preventDefault()
        applyRule((x) => rules.togglePause(x, now))
      } else if (e.key === 'Enter' && g.phase === 'timeout') {
        e.preventDefault()
        applyRule((x) => rules.showAnswer(x, now))
      } else if (e.key === 'Enter' && g.phase === 'result') {
        e.preventDefault()
        applyRule((x) => rules.continueGame(x, now))
      }
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [])
}

/** The running match: scoreboard on top, the current step below. */
export function ControlPage() {
  const game = useGameStore((s) => s.game)
  useShortcuts()
  useEffect(() => {
    if (!game) navigate({ name: 'home' })
  }, [game])
  if (!game) return null

  const Stage = STAGES[game.phase]
  const n = game.teams.length
  return (
    <>
      <div className="editor-bar">
        <button className="btn btn--ghost" type="button" onClick={() => navigate({ name: 'home' })}>
          → {t('matches')}
        </button>
        <h1>{matchTitle(game.match)}</h1>
        {game.pool === 'backup' && <span className="badge badge--gold">{t('tiebreak')}</span>}
        <span className="spacer" />
        <button
          className="btn btn--ghost btn--danger btn--small"
          type="button"
          disabled={game.phase === 'finished'}
          onClick={() =>
            void askConfirm({ title: t('confirmEndTitle'), text: t('confirmEnd'), yes: t('endMatch') }).then(
              (yes) => yes && applyRule((g) => rules.endNow(g, Date.now())),
            )
          }
        >
          {t('endMatch')}
        </button>
      </div>
      <div className={`scoreboard scoreboard--${n}${n > 2 ? ' scoreboard--multi' : ''}`}>
        {n === 2 ? (
          <>
            <TeamPanel game={game} index={0} />
            <div className="scoreboard__vs">VS</div>
            <TeamPanel game={game} index={1} />
          </>
        ) : (
          game.teams.map((_, i) => <TeamPanel key={i} game={game} index={i} />)
        )}
      </div>
      <div className={`card stage stage--${game.phase}`}>
        <Stage game={game} />
      </div>
    </>
  )
}
