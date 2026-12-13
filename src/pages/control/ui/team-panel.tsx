import { HELP_KINDS } from '@/entities/match'
import { applyRule, rules, type Game } from '@/features/run-game'
import { t } from '@/shared/texts'
import { Icon } from '@/shared/ui'

const TURN_PHASES = ['board', 'question', 'reveal', 'timeout', 'result']

/** One team on the organizer's scoreboard: name, turn tag, helps left, score, and − / + to fix the score. */
export function TeamPanel({ game, index }: { game: Game; index: number }) {
  const team = game.teams[index]
  const isTurn = rules.activeTeam(game) === index && TURN_PHASES.includes(game.phase)
  const out = rules.isOut(game, index)
  const locked = out || game.phase === 'finished'
  const adjust = (delta: number) => applyRule((g) => rules.adjustScore(g, index, delta, Date.now()))
  return (
    <div className={`team team--${index} ${isTurn ? 'team--turn' : ''} ${out ? 'team--out' : ''}`} title={out ? t('outOfPlay') : undefined}>
      <div className="team__info">
        <div className="team__top">
          <span className="team__name" dir="auto" title={team.name}>
            {team.name}
          </span>
          {isTurn && <span className="turn-tag">{t('yourTurn')}</span>}
        </div>
        <div className="team__helps">
          {HELP_KINDS.map((k) => (
            <span
              key={k}
              className={`help-chip ${team.helps[k] ? '' : 'is-used'}`}
              title={t(`help_${k}`)}
              role="img"
              aria-label={t(`help_${k}`)}
            >
              <Icon name={k} />
            </span>
          ))}
        </div>
      </div>
      <div className="team__score" aria-label={`${team.name}: ${team.score}`}>
        {team.score}
      </div>
      <div className="team__adjust" title={out ? t('outOfPlay') : t('adjust')}>
        <button className="icon-btn icon-btn--small" type="button" disabled={locked} aria-label={`${t('adjust')} +1`} onClick={() => adjust(1)}>
          +
        </button>
        <button className="icon-btn icon-btn--small" type="button" disabled={locked} aria-label={`${t('adjust')} −1`} onClick={() => adjust(-1)}>
          −
        </button>
      </div>
    </div>
  )
}
