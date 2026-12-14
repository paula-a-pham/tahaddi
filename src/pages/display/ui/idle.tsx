import { Fragment } from 'react'
import { rankOrder } from '@/entities/match'
import type { IdleView, ResultRow } from '@/shared/display-protocol'
import { t } from '@/shared/texts'
import { BrandMark, appNameOf, normalizeLook } from '@/entities/look'

function Row({ r }: { r: ResultRow }) {
  const isDraw = r.winner === 'draw'
  if (r.teams.length > 2) {
    // 3–4 teams: match pill, then the teams in ranked order with their scores at the row's end.
    return (
      <div className={`r-row r-row--multi ${isDraw ? 'is-draw' : ''}`}>
        <div className="r-row__match">{t('matchShort', { n: r.number })}</div>
        <div className="r-row__teams">
          {rankOrder(r.scores).map((i, k) => (
            <Fragment key={i}>
              {k > 0 && <i className="r-row__sep">·</i>}
              <span className={`r-row__entry ${r.winner === i ? 'is-win' : ''}`}>
                <span className="r-row__name">
                  <bdi>{r.teams[i]}</bdi>
                </span>
                <b className="r-row__pts">{r.scores[i]}</b>
              </span>
            </Fragment>
          ))}
          {isDraw && <span className="r-row__draw">{t('draw')}</span>}
        </div>
      </div>
    )
  }
  const winA = r.winner === 0
  const winB = r.winner === 1
  // Columns (RTL): match pill | flexible gap | team A | score | team B.
  return (
    <div className={`r-row ${isDraw ? 'is-draw' : ''}`}>
      <div className="r-row__match">{t('matchShort', { n: r.number })}</div>
      <div className={`r-row__team r-row__team--a ${winA ? 'is-win' : ''}`}>
        <span className="r-row__name">
          <bdi>{r.teams[0]}</bdi>
        </span>
      </div>
      <div className="r-row__score">
        <span className="r-row__nums">
          <span className={winA ? 'is-win' : ''}>{r.scores[0]}</span>
          <i>–</i>
          <span className={winB ? 'is-win' : ''}>{r.scores[1]}</span>
        </span>
        <span className={`r-row__draw ${isDraw ? '' : 'is-placeholder'}`} aria-hidden={!isDraw}>
          {t('draw')}
        </span>
      </div>
      <div className={`r-row__team r-row__team--b ${winB ? 'is-win' : ''}`}>
        <span className="r-row__name">
          <bdi>{r.teams[1]}</bdi>
        </span>
      </div>
    </div>
  )
}

/** No match running: the competition's name and the results of the matches played so far. */
export function Idle({ view }: { view: IdleView | null }) {
  const results = view?.results ?? []
  const competition = view?.competition ?? ''
  const appName = appNameOf(normalizeLook(view?.look))
  const twoCols = results.length > 6
  const rowsPerCol = twoCols ? Math.ceil(results.length / 2) : Math.max(results.length, 1)
  // Smaller rows when there are many, so the board always fits.
  const rowFont = twoCols ? Math.min(3, 38 / rowsPerCol / 2.4) : Math.min(3.4, 46 / Math.max(rowsPerCol, 4) / 2.6)
  return (
    <div className={`idle ${results.length ? 'idle--results' : ''}`}>
      <div className="idle-hero">
        <div className="idle-hero__rays" aria-hidden="true" />
        <div className="idle-hero__icon">
          <BrandMark logo={view?.look.logo ?? null} />
        </div>
        <div className="idle-hero__text">
          <h1 className="idle-hero__title" dir="auto">
            {competition || appName}
          </h1>
          {competition && <div className="idle-hero__sub">{appName}</div>}
        </div>
        {results.length > 0 && (
          <div className="idle-hero__icon" aria-hidden="true">
            <BrandMark logo={view?.look.logo ?? null} />
          </div>
        )}
      </div>
      {results.length ? (
        <section className="r-board">
          <h2 className="r-board__title">
            <span>{t('resultsTitle')}</span>
          </h2>
          <div className={`r-list ${twoCols ? 'r-list--two' : ''}`} data-size={rowFont.toFixed(2)} style={{ fontSize: `calc(${rowFont.toFixed(2)} * var(--u))` }}>
            {results.map((r) => (
              <Row key={r.number} r={r} />
            ))}
          </div>
        </section>
      ) : (
        <div className="idle-wait">
          <div className="idle-wait__dots">
            <i />
            <i />
            <i />
          </div>
          <p>{t('waiting')}</p>
        </div>
      )}
    </div>
  )
}
