import { t } from '@/shared/texts'
import { statusOf } from '../model/rules'
import type { Match } from '../model/types'

/** Draft / ready / played tag. */
export function StatusBadge({ match }: { match: Match }) {
  const status = statusOf(match)
  return <span className={`status status--${status}`}>{t(`status_${status}`)}</span>
}
