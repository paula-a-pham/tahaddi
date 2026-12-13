import { MAX_CHOICES, choiceLetter, hasChoices, type Question } from '@/entities/match'
import { t } from '@/shared/texts'
import { Icon } from '@/shared/ui'

interface QuestionBodyProps {
  question: Question
  index: number
  total: number
  onChange: (change: (q: Question) => void) => void
  onMove: (dir: -1 | 1) => void
  onDelete: () => void
}

/** The open question: its text, its answer, and the move and delete buttons. */
export function QuestionBody({ question: q, index, total, onChange, onMove, onDelete }: QuestionBodyProps) {
  const radioName = `answer-${q.id}`
  let answer
  if (q.type === 'tf') {
    answer = (
      <>
        <div className="field">
          <span>{t('correctAnswer')}</span>
          <div className="tf-row">
            {[t('true'), t('false')].map((label, ci) => (
              <label key={ci} className={`pill ${q.answer === ci ? 'pill--on' : ''}`}>
                <input type="radio" name={radioName} checked={q.answer === ci} onChange={() => onChange((x) => (x.answer = ci))} />
                {label}
              </label>
            ))}
          </div>
        </div>
        {q.answer === 1 && (
          <label className="field field--correction">
            <span>{t('correctionOptional')}</span>
            <textarea
              rows={2}
              dir="auto"
              placeholder={t('correctionPlaceholder')}
              value={q.correction}
              onChange={(e) => onChange((x) => (x.correction = e.target.value))}
            />
          </label>
        )}
      </>
    )
  } else if (hasChoices(q.type)) {
    answer = (
      <div className="field">
        <span>
          {t('choices')} — {t('markCorrectInfo')}
        </span>
        {q.choices.map((c, ci) => (
          <div key={ci} className={`choice-row ${q.answer === ci ? 'is-correct' : ''}`}>
            <label className="choice-radio" title={t('correctAnswer')}>
              <input
                type="radio"
                name={radioName}
                checked={q.answer === ci}
                aria-label={`${t('correctAnswer')}: ${choiceLetter(ci)}`}
                onChange={() => onChange((x) => (x.answer = ci))}
              />
              <span className="letter">{choiceLetter(ci)}</span>
            </label>
            <input
              type="text"
              dir="auto"
              value={c}
              placeholder={t('choicePlaceholder', { l: choiceLetter(ci) })}
              aria-label={t('choicePlaceholder', { l: choiceLetter(ci) })}
              onChange={(e) => onChange((x) => (x.choices[ci] = e.target.value))}
            />
            <button
              className="icon-btn icon-btn--small"
              type="button"
              title={t('removeChoice')}
              aria-label={t('removeChoice')}
              disabled={q.choices.length <= 2}
              onClick={() =>
                onChange((x) => {
                  x.choices.splice(ci, 1)
                  if (x.answer === ci) x.answer = null
                  else if (x.answer !== null && x.answer > ci) x.answer -= 1
                })
              }
            >
              ✕
            </button>
          </div>
        ))}
        {q.choices.length < MAX_CHOICES && (
          <div>
            <button className="btn btn--ghost btn--small" type="button" onClick={() => onChange((x) => x.choices.push(''))}>
              <Icon name="plus" /> {t('addChoice')}
            </button>
          </div>
        )}
      </div>
    )
  } else if (q.type === 'complete') {
    answer = (
      <label className="field">
        <span>{t('completeAnswer')}</span>
        <input
          type="text"
          dir="auto"
          value={q.model}
          placeholder={t('answerPlaceholder')}
          onChange={(e) => onChange((x) => (x.model = e.target.value))}
        />
      </label>
    )
  } else {
    answer = (
      <label className="field">
        <span>{t('modelAnswer')}</span>
        <textarea rows={2} dir="auto" value={q.model} onChange={(e) => onChange((x) => (x.model = e.target.value))} />
      </label>
    )
  }

  return (
    <div className="q-body">
      <label className="field">
        <span>
          {t('questionText')}
          {q.type === 'complete' ? ` — ${t('completeHint')}` : ''}
        </span>
        <textarea
          rows={2}
          dir="auto"
          data-question-text
          placeholder={t('questionPlaceholder')}
          value={q.text}
          onChange={(e) => onChange((x) => (x.text = e.target.value))}
        />
      </label>
      {answer}
      <div className="q-body__foot">
        <button className="btn btn--ghost btn--small" type="button" disabled={index === 0} onClick={() => onMove(-1)}>
          ↑ {t('moveUp')}
        </button>
        <button className="btn btn--ghost btn--small" type="button" disabled={index >= total - 1} onClick={() => onMove(1)}>
          ↓ {t('moveDown')}
        </button>
        <span className="spacer" />
        <button className="btn btn--ghost btn--small btn--danger" type="button" onClick={onDelete}>
          <Icon name="trash" /> {t('removeQuestion')}
        </button>
      </div>
    </div>
  )
}
