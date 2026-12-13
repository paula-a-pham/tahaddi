import { t } from '@/shared/texts'
import { rankOrder } from '../model/rules'
import type { MatchResult } from '../model/types'

/** A small scoreboard: one row per team (name and score), the winner highlighted.
 *  2 teams keep their order; 3–4 teams are listed by rank. */
export function ResultMini({ result }: { result: MatchResult }) {
  const best = Math.max(...result.scores)
  const order = result.teams.length > 2 ? rankOrder(result.scores) : result.teams.map((_, i) => i)
  return (
    <div className="mini">
      {order.map((i) => (
        <div key={i} className={`mini__row ${result.winner === i ? 'is-winner' : ''}`}>
          <span className={`mini__dot team-color--${i}`} />
          <span className="mini__name" dir="auto" title={result.teams[i]}>
            {result.teams[i]}
          </span>
          {result.winner === 'draw' && result.scores[i] === best && <span className="mini__draw">{t('draw')}</span>}
          <span className="mini__score">{result.scores[i]}</span>
        </div>
      ))}
    </div>
  )
}
