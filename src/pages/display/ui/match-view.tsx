import { Fragment, useEffect, useRef } from 'react'
import { choiceLetter, rankOrder } from '@/entities/match'
import type { GameView } from '@/shared/display-protocol'
import { formatTime, useNow } from '@/shared/lib'
import { BrandMark, appNameOf, normalizeLook } from '@/entities/look'
import { t } from '@/shared/texts'
import { Icon } from '@/shared/ui'

const RING_LEN = 2 * Math.PI * 52
const QUESTION_PHASES = ['question', 'reveal', 'timeout', 'result']
const ltr = (s: string) => <bdi dir="ltr">{s}</bdi>

/** "____" in a complete question shows as a blank line. */
function QuestionText({ text }: { text: string }) {
  return (
    <>
      {text.split('\n').map((line, li) => (
        <Fragment key={li}>
          {li > 0 && <br />}
          {line.split(/_{3,}/).map((part, pi) => (
            <Fragment key={pi}>
              {pi > 0 && <span className="blank" />}
              {part}
            </Fragment>
          ))}
        </Fragment>
      ))}
    </>
  )
}

const activeTeam = (v: GameView) => (v.phase === 'board' ? v.turn : v.q && QUESTION_PHASES.includes(v.phase) ? v.q.team : -1)
const tbTeams = (v: GameView) => (v.tbTeams?.length ? v.tbTeams : v.teams.map((_, i) => i))
const isOut = (v: GameView, i: number) => v.phase !== 'finished' && (v.phase === 'tie' || v.pool === 'backup') && !tbTeams(v).includes(i)

/** The score; when it goes up it gets a short bump animation. */
function Score({ score }: { score: number }) {
  const el = useRef<HTMLDivElement>(null)
  const prev = useRef(score)
  useEffect(() => {
    if (score > prev.current && el.current) {
      el.current.classList.remove('bump')
      void el.current.offsetWidth // restart the animation
      el.current.classList.add('bump')
    }
    prev.current = score
  }, [score])
  return (
    <div className="d-team__score" ref={el}>
      {score}
    </div>
  )
}

function TeamCard({ view, index }: { view: GameView; index: number }) {
  const tm = view.teams[index]
  const active = activeTeam(view) === index
  const winner = view.phase === 'finished' && view.winner === index
  const gained = view.phase === 'result' && view.q?.team === index && view.q.outcome === 'correct'
  return (
    <div className={`d-team d-team--${index} ${active ? 'is-active' : ''} ${winner ? 'is-winner' : ''} ${isOut(view, index) ? 'is-out' : ''}`}>
      {/* The turn row is always there (hidden when not needed) so all cards keep the same layout. */}
      <div className={`d-team__turn ${active && view.phase === 'board' ? '' : 'is-hidden'}`}>{t('yourTurn')}</div>
      <div className="d-team__name" dir="auto">
        {tm.name}
      </div>
      <div className="d-team__scorebox">
        <Score score={tm.score} />
        {gained && <div className="d-team__plus">{ltr(`+${view.q!.worth}`)}</div>}
      </div>
      {/* With 3–4 helps the small cards show only the icons (the names would be cut off). */}
      <div className={`d-team__helps ${view.helps.length > 2 ? 'd-team__helps--many' : ''}`}>
        {view.helps.map((h) => (
          <span key={h.id} className={`d-help ${tm.helps[h.id] ? '' : 'is-used'}`} title={h.name}>
            <Icon name={h.icon} />
            <small dir="auto">{h.name}</small>
          </span>
        ))}
      </div>
    </div>
  )
}

/** Tiles fill the center: a column count that keeps them roughly landscape. */
function Tiles({ view }: { view: GameView }) {
  const n = view.tiles.length
  const cols = Math.max(1, Math.ceil(Math.sqrt(n * 1.1)))
  const rows = Math.max(1, Math.ceil(n / cols))
  const font = Math.min(9, 40 / rows)
  return (
    <div
      className={`d-tiles ${view.pool === 'backup' ? 'd-tiles--backup' : ''}`}
      style={{ gridTemplateColumns: `repeat(${cols},1fr)`, gridTemplateRows: `repeat(${rows},1fr)`, fontSize: `calc(${font} * var(--u))` }}
    >
      {view.tiles.map((opened, i) => (
        <div key={i} className={`d-tile ${opened ? 'is-opened' : ''}`} style={{ animationDelay: `${Math.min(i * 40, 800)}ms` }}>
          <span>{i + 1}</span>
        </div>
      ))}
    </div>
  )
}

/** The time left, as a ring. Before it's started it waits in a calm look. */
function TimerRing({ view }: { view: GameView }) {
  const tm = view.q!.timer
  const now = useNow(200, tm.running)
  const ms = Math.max(0, tm.running ? tm.endsAt - now : tm.remaining)
  const waiting = view.phase === 'question' && !tm.running && !tm.started
  const cls = [
    'd-timer',
    waiting && 'is-waiting',
    view.phase === 'question' && !waiting && ms <= 10000 && 'is-low',
    view.phase === 'question' && !tm.running && !waiting && 'is-paused',
  ]
  return (
    <div className={cls.filter(Boolean).join(' ')}>
      <svg viewBox="0 0 120 120" aria-hidden="true">
        <circle className="track" cx="60" cy="60" r="52" />
        <circle
          className="bar"
          cx="60"
          cy="60"
          r="52"
          strokeDasharray={RING_LEN}
          strokeDashoffset={RING_LEN * (1 - Math.min(1, tm.total ? ms / tm.total : 0))}
        />
      </svg>
      <span>{formatTime(ms)}</span>
    </div>
  )
}

function Countdown({ revealAt }: { revealAt: number }) {
  const now = useNow(100)
  const left = Math.min(3, Math.max(1, Math.ceil((revealAt - now) / 1000)))
  return (
    <div className="d-countdown">
      <span key={left} className="pop">
        {left}
      </span>
    </div>
  )
}

function Question({ view }: { view: GameView }) {
  const q = view.q!
  const isResult = view.phase === 'result'
  const isOver = isResult || view.phase === 'timeout' // time's up: the verdict shows, the answer stays hidden
  const good = q.outcome === 'correct'
  const open = !q.choices.length // no choices: the question gets the extra room
  const textSize = (q.text.length > 160 ? 3.4 : q.text.length > 90 ? 4 : 4.8) * (open ? 1.25 : 1)
  const choiceClass = (ci: number) => {
    if (q.removed?.includes(ci)) return 'is-removed'
    if (view.phase === 'reveal' && q.selected === ci) return 'is-selected'
    if (!isResult) return ''
    return ci === q.correct ? 'is-correct' : ci === q.selected ? 'is-wrong' : 'is-dim'
  }
  return (
    <div className={`d-q ${open ? 'd-q--open' : ''}`}>
      <div className="d-q__top">
        <span className="d-q__num">{t(q.pool === 'backup' ? 'bLabel' : 'qLabel', { n: q.number })}</span>
        <span className={`d-q__team d-q__team--${q.team}`} dir="auto">
          {view.teams[q.team]?.name}
        </span>
        <span className="d-q__worth">
          <Icon name="star" /> {t('worth', { n: q.worth })}
        </span>
      </div>
      <div className={`d-q__body ${isOver ? (good ? 'is-good' : 'is-bad') : ''}`}>
        <div className="d-q__text" dir="auto" style={{ fontSize: `calc(${textSize} * var(--u) * var(--k))` }}>
          <QuestionText text={q.text} />
        </div>
        {isOver ? (
          <div className={`d-verdict ${good ? 'is-good' : 'is-bad'}`}>
            <div className="d-verdict__icon">{good ? '✓' : '✕'}</div>
            <div className="d-verdict__label">{good ? t('correctBig') : q.outcome === 'timeout' ? t('timeUp') : t('wrongBig')}</div>
            {good && <div className="d-verdict__pts">{ltr(`+${q.worth}`)}</div>}
          </div>
        ) : (
          <TimerRing view={view} />
        )}
      </div>
      {q.helpsUsed.length > 0 && (
        <div className="d-used-row">
          {q.helpsUsed.map((id) => {
            const h = view.helps.find((x) => x.id === id)
            return (
              h && (
                <span key={id} className="d-used">
                  <Icon name={h.icon} /> <span dir="auto">{h.name}</span> · {ltr(`+${view.helpTime}`)} ث
                </span>
              )
            )
          })}
        </div>
      )}
      {q.choices.length > 0 && (
        <div className={`d-choices ${q.type === 'tf' ? 'd-choices--tf' : ''}`}>
          {q.choices.map((c, ci) => (
            <div key={ci} className={`d-choice ${choiceClass(ci)}`}>
              {q.type !== 'tf' && <span className="d-letter">{choiceLetter(ci)}</span>}
              <span className="d-choice__text" dir="auto">
                {c}
              </span>
            </div>
          ))}
        </div>
      )}
      {isResult && q.model && (
        <div className="d-answer" dir="auto">
          {t('answerIs', { a: q.model })}
        </div>
      )}
      {isResult && q.correction && (
        <div className="d-answer d-answer--correction" dir="auto">
          {t('correctionIs', { a: q.correction })}
        </div>
      )}
      {view.phase === 'reveal' && <Countdown revealAt={q.revealAt} />}
    </div>
  )
}

/* The names are already in the team cards, so the tie screen shows the tied teams' scores in their colors. */
function Tie({ view }: { view: GameView }) {
  const tied = view.teams.length === 2 ? [0, 1] : tbTeams(view)
  return (
    <div className="d-big d-big--tie">
      <div className="d-big__title">{t('tieTitle')}</div>
      <div className="d-big__eq">
        {tied.map((i, k) => (
          <Fragment key={i}>
            {k > 0 && <i>=</i>}
            <span className={`d-big__team--${i}`}>{view.teams[i].score}</span>
          </Fragment>
        ))}
      </div>
      {!view.noBackup && <div className="d-big__sub">{t('tieSub')}</div>}
    </div>
  )
}

function Finished({ view }: { view: GameView }) {
  const isDraw = view.winner === 'draw' || view.winner === null || !view.teams[view.winner]
  return (
    <div className={`d-win ${isDraw ? 'is-draw' : ''}`}>
      <div className="d-win__rays" aria-hidden="true" />
      <div className="d-win__trophy">
        <Icon name="trophy" />
      </div>
      <div className="d-win__label">{isDraw ? t('finalScore') : t('congrats')}</div>
      <div className="d-win__name" dir="auto">
        {isDraw ? t('draw') : view.teams[view.winner as number].name}
      </div>
      {!isDraw && (
        <div className="d-win__tag">
          <Icon name="star" /> {t('winner')} <Icon name="star" />
        </div>
      )}
      {view.teams.length === 2 ? (
        <div className="d-win__score">
          <span dir="auto">{view.teams[0].name}</span>
          <b>{view.teams[0].score}</b>
          <i>–</i>
          <b>{view.teams[1].score}</b>
          <span dir="auto">{view.teams[1].name}</span>
        </div>
      ) : (
        <div className="d-win__score d-win__score--multi">
          {rankOrder(view.teams.map((x) => x.score)).map((i, k) => (
            <Fragment key={i}>
              {k > 0 && <i>·</i>}
              <span className={`d-win__entry d-win__entry--${i} ${view.winner === i ? 'is-win' : ''}`}>
                <span dir="auto">{view.teams[i].name}</span>
                <b>{view.teams[i].score}</b>
              </span>
            </Fragment>
          ))}
        </div>
      )}
    </div>
  )
}

/** A running match: header, team cards, and the current step in the center. */
export function MatchView({ view }: { view: GameView }) {
  let center = null
  if (view.phase === 'board') {
    const name = view.teams[view.turn]?.name ?? ''
    const [before, after] = t('choosePrompt', { team: '\u0000' }).split('\u0000')
    center = (
      <>
        <div className="d-prompt">
          {before}
          <span className={`d-prompt__team d-prompt__team--${view.turn}`} dir="auto">
            {name}
          </span>
          {after}
        </div>
        <Tiles view={view} />
      </>
    )
  } else if (view.q && QUESTION_PHASES.includes(view.phase)) center = <Question view={view} />
  else if (view.phase === 'tie') center = <Tie view={view} />
  else if (view.phase === 'finished') center = <Finished view={view} />

  const stepKey = [view.phase, view.pool, view.q?.number ?? ''].join('|')
  const finished = view.phase === 'finished'
  const n = view.teams.length
  const centerEl = (
    <div key={stepKey} className="d-center enter">
      {center}
    </div>
  )
  return (
    <>
      <header className="d-head">
        <div className="d-brand">
          <span className="d-brand__icon">
            <BrandMark logo={view.look.logo} />
          </span>
          <span className="d-brand__name" dir="auto">
            {view.competition || appNameOf(normalizeLook(view.look))}
          </span>
        </div>
        <div className="d-head__match">
          <h1 className="d-match-name">{view.matchName}</h1>
          {view.pool === 'backup' && <span className="d-badge">{t('tiebreak')}</span>}
        </div>
      </header>
      {n === 2 ? (
        <div className={`d-main ${finished ? 'd-main--finished' : ''}`}>
          <TeamCard view={view} index={0} />
          {centerEl}
          <TeamCard view={view} index={1} />
        </div>
      ) : (
        <div className={`d-main d-main--multi ${finished ? 'd-main--finished' : ''}`}>
          <div className={`d-teams d-teams--${n}`}>
            {view.teams.map((_, i) => (
              <TeamCard key={i} view={view} index={i} />
            ))}
          </div>
          {centerEl}
        </div>
      )}
    </>
  )
}
