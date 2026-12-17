import { choiceLetter, helpInfo, isJudged, questionChoices, questionLabel, rankOrder, type Question } from '@/entities/match'
import { applyRule, clearGame, rules, type Game } from '@/features/run-game'
import { navigate } from '@/shared/router'
import { formatTime, useNow } from '@/shared/lib'
import { t } from '@/shared/texts'
import { Icon } from '@/shared/ui'

const now = () => Date.now()
const Plus = ({ n }: { n: number }) => <bdi dir="ltr">+{n}</bdi>

/** "أ) القاهرة", or just the word for true/false. */
const answerLabel = (q: Question) =>
  q.answer === null ? '' : (q.type === 'tf' ? '' : `${choiceLetter(q.answer)}) `) + questionChoices(q)[q.answer]

/** The team picks a question number. */
export function BoardStage({ game }: { game: Game }) {
  const list = game.match[game.pool]
  const opened = game.opened[game.pool]
  return (
    <>
      <div className="stage__top">
        <p className="stage__hint">
          {t('pickQuestion', { team: '\u0000' })
            .split('\u0000')
            .flatMap((part, i) => (i ? [<strong key={i} dir="auto">{game.teams[game.turn].name}</strong>, part] : [part]))}
        </p>
        <span className="badge">{t('opened', { a: opened.length, b: list.length })}</span>
      </div>
      <div className="tiles">
        {list.map((q, i) => {
          const isOpened = opened.includes(i)
          return (
            <button
              key={i}
              className={`tile ${isOpened ? 'tile--opened' : ''} ${game.pool === 'backup' ? 'tile--backup' : ''}`}
              type="button"
              disabled={isOpened}
              onClick={() => applyRule((g) => rules.openQuestion(g, i, now()))}
            >
              {i + 1}
              <small>{t(`type_${q.type}`)}</small>
            </button>
          )
        })}
      </div>
    </>
  )
}

function Timer({ game }: { game: Game }) {
  const gq = game.q!
  const time = useNow(200, gq.running)
  const ms = gq.running ? gq.endsAt - time : gq.remaining
  const cls = gq.running ? (ms <= 10000 ? 'timer--low' : '') : gq.started ? 'timer--paused' : 'timer--waiting'
  return <div className={`timer ${cls}`}>{formatTime(ms)}</div>
}

/** The open question: the timer, the helps, and the answer buttons. */
export function QuestionStage({ game }: { game: Game }) {
  const gq = game.q!
  const q = rules.currentQuestion(game)!
  const team = game.teams[gq.team]
  const timerLabel = gq.running ? t('pause') : gq.started ? t('resumeTimer') : t('startTimer')
  const answer = (value: number | 'correct' | 'wrong') => applyRule((g) => rules.selectAnswer(g, value, now()))
  return (
    <>
      <div className="q-head">
        <span className="badge">
          {questionLabel(gq.pool, gq.index)} · {t(`type_${q.type}`)}
        </span>
        <span className="badge badge--gold">{t('worth', { n: rules.pointsFor(game, gq) })}</span>
        <span className={`badge badge--team team-color--${gq.team}`} dir="auto">
          {team.name}
        </span>
      </div>
      <div className="q-main">
        <div className="q-text" dir="auto">
          {q.text}
        </div>
        <div className="timer-box">
          <Timer game={game} />
          <button
            className={`btn btn--small ${gq.started ? '' : 'btn--gold'}`}
            type="button"
            onClick={() => applyRule((g) => rules.togglePause(g, now()))}
          >
            {!gq.started && <Icon name="play" />} {timerLabel}
          </button>
        </div>
      </div>
      {/* No helps in the tie-break. */}
      {game.match.helps.length > 0 && gq.pool !== 'backup' && (
      <div className="helps-row">
        <span className="label">{t('helps')}:</span>
        {game.match.helps.map(helpInfo).map((h) => (
          <button
            key={h.id}
            className={`btn btn--small help-btn ${gq.helpsUsed.includes(h.id) ? 'help-btn--used' : ''}`}
            type="button"
            disabled={!rules.canUseHelp(game, h.id)}
            onClick={() => applyRule((g) => rules.useHelp(g, h.id))}
          >
            <Icon name={h.icon} /> <span dir="auto">{h.name}</span>
          </button>
        ))}
      </div>
      )}
      {isJudged(q.type) ? (
        <>
          <p className="label">{t('essayJudge')}</p>
          {q.model && (
            <p className="org-note" dir="auto">
              {t('answerIs', { a: q.model })}
            </p>
          )}
          <div className="judge">
            <button className="btn btn--good btn--big" type="button" onClick={() => answer('correct')}>
              ✓ {t('correct')}
            </button>
            <button className="btn btn--bad btn--big" type="button" onClick={() => answer('wrong')}>
              ✕ {t('wrong')}
            </button>
          </div>
        </>
      ) : (
        <>
          <p className="label">{t('teamAnswer')}</p>
          <div className="answers">
            {questionChoices(q).map((c, ci) => {
              const removed = gq.removed?.includes(ci) ?? false
              return (
              <button
                key={ci}
                className={`answer-btn ${ci === q.answer ? 'is-key' : ''} ${removed ? 'is-removed' : ''}`}
                type="button"
                disabled={removed}
                onClick={() => answer(ci)}
              >
                {q.type !== 'tf' && <span className="letter">{choiceLetter(ci)}</span>}
                <span dir="auto">{c}</span>
                {ci === q.answer && (
                  <span className="key-mark" aria-label={t('correctAnswer')}>
                    <Icon name="check" />
                  </span>
                )}
              </button>
              )
            })}
          </div>
          {q.type === 'tf' && q.correction && (
            <p className="org-note" dir="auto">
              {t('correctionIs', { a: q.correction })}
            </p>
          )}
        </>
      )}
    </>
  )
}

/** 3-2-1 before the answer shows. */
export function RevealStage({ game }: { game: Game }) {
  const time = useNow(100)
  const left = Math.min(3, Math.max(1, Math.ceil((game.q!.revealAt - time) / 1000)))
  return (
    <div className="reveal">
      <div className="reveal__num">{left}</div>
      <p className="muted">{t('revealing')}</p>
    </div>
  )
}

/** Time ran out: everything waits until the organizer shows the answer. */
export function TimeoutStage({ game }: { game: Game }) {
  const q = rules.currentQuestion(game)!
  const key = isJudged(q.type) ? q.model : answerLabel(q)
  return (
    <div className="result result--bad">
      <div className="result__badge">✕</div>
      <div className="result__title">{t('timeUp')}</div>
      {key && (
        <p className="org-note" dir="auto">
          {t('answerIs', { a: key })}
        </p>
      )}
      <p className="muted">{t('timeoutNote')}</p>
      <button className="btn btn--gold btn--big" type="button" onClick={() => applyRule((g) => rules.showAnswer(g, now()))}>
        <Icon name="check" /> {t('showAnswer')}
      </button>
    </div>
  )
}

export function ResultStage({ game }: { game: Game }) {
  const gq = game.q!
  const q = rules.currentQuestion(game)!
  const good = gq.outcome === 'correct'
  const key = isJudged(q.type) ? q.model : answerLabel(q)
  return (
    <div className={`result ${good ? 'result--good' : 'result--bad'}`}>
      <div className="result__badge">{good ? <Icon name="check" /> : '✕'}</div>
      <div className="result__title">
        {good ? (
          <>
            {t('correctBig')} <Plus n={rules.pointsFor(game, gq)} />
          </>
        ) : gq.outcome === 'timeout' ? (
          t('timeUp')
        ) : (
          t('wrongBig')
        )}
      </div>
      {key && <p dir="auto">{t('answerIs', { a: key })}</p>}
      {q.type === 'tf' && q.correction && <p dir="auto">{t('correctionIs', { a: q.correction })}</p>}
      <button className="btn btn--gold btn--big" type="button" onClick={() => applyRule((g) => rules.continueGame(g, now()))}>
        {t('continue')} ←
      </button>
    </div>
  )
}

export function TieStage({ game }: { game: Game }) {
  const { n, each } = rules.tieCount(game)
  return (
    <div className="result">
      <div className="result__title result__title--gold">{t('tieTitle')}</div>
      {game.teams.length > 2 && game.tbTeams && (
        <p className="tie-teams">
          {t('tieBetween', { teams: '' })}
          {game.tbTeams.map((i, k) => (
            <span key={i}>
              {k > 0 && '، '}
              <span dir="auto" className={`team-text--${i}`}>
                {game.teams[i].name}
              </span>
            </span>
          ))}
        </p>
      )}
      {game.noBackup ? (
        <>
          <p>{t('noBackup')}</p>
          <button className="btn btn--gold btn--big" type="button" onClick={() => applyRule((g) => rules.finish(g, 'draw', now()))}>
            {t('declareDraw')}
          </button>
        </>
      ) : (
        <>
          <p>{t('tieSub')}</p>
          <p className="muted">{t('tieCount', { n, k: each })}</p>
          <button className="btn btn--gold btn--big" type="button" onClick={() => applyRule((g) => rules.startTiebreak(g))}>
            {t('startTiebreak')}
          </button>
        </>
      )}
    </div>
  )
}

export function FinishedStage({ game }: { game: Game }) {
  const [a, b] = game.teams
  return (
    <div className="result result--win">
      <div className="result__trophy">
        <Icon name="trophy" />
      </div>
      <div className="result__title result__title--gold">
        {game.winner === 'draw' || game.winner === null ? (
          t('draw')
        ) : (
          <>
            {t('congrats')} <span dir="auto">{game.teams[game.winner].name}</span>
          </>
        )}
      </div>
      {game.teams.length === 2 ? (
        <p className="final">
          {t('finalScore')}: <span dir="auto">{a.name}</span>{' '}
          <strong>
            <span>{a.score}</span>
            <i>–</i>
            <span>{b.score}</span>
          </strong>{' '}
          <span dir="auto">{b.name}</span>
        </p>
      ) : (
        <div className="final final--multi">
          <span>{t('finalScore')}:</span>
          {rankOrder(game.teams.map((x) => x.score)).map((i) => (
            <span key={i} className={`final__team ${game.winner === i ? 'is-winner' : ''}`}>
              <i className={`mini__dot team-color--${i}`} />
              <span dir="auto">{game.teams[i].name}</span>
              <strong>{game.teams[i].score}</strong>
            </span>
          ))}
        </div>
      )}
      <button
        className="btn btn--gold btn--big"
        type="button"
        onClick={() => {
          clearGame()
          navigate({ name: 'home' })
        }}
      >
        {t('finishAndHome')}
      </button>
    </div>
  )
}
