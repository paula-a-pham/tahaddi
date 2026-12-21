import { useRef, useState } from 'react'
import { getCompetition, setCompetition } from '@/entities/competition'
import { StatusBadge, getMatches, importMatches, matchTitle, type Match } from '@/entities/match'
import { t } from '@/shared/texts'
import { Icon, Modal, showToast } from '@/shared/ui'
import { parseFile, type ImportedFile } from '../model/files'
import './import.css'

function addImported(list: Match[], competition: string, replaceIds?: ReadonlySet<string>) {
  if (!importMatches(list, replaceIds)) return // the account is full: it said so
  if (competition && !getCompetition()) setCompetition(competition)
  showToast(t('importDone', { n: list.length }))
}

/** The matches of the file that are already in the app (same id). */
const existingIds = (file: ImportedFile) => new Set(file.matches.filter((m) => getMatches().some((x) => x.id === m.id)).map((m) => m.id))

/**
 * Choose which matches of the file to load. A match already in the app gets a choice:
 * replace it, or add the file's copy as a new match (the safe choice, so it's chosen at first).
 */
function ImportPicker({ file, onClose }: { file: ImportedFile; onClose: () => void }) {
  const [exists] = useState(() => existingIds(file))
  const [picked, setPicked] = useState(() => file.matches.map(() => true))
  const [replace, setReplace] = useState<ReadonlySet<string>>(new Set())
  const count = picked.filter(Boolean).length
  const single = file.matches.length === 1
  const confirm = () => {
    const list = file.matches.filter((_, i) => picked[i])
    onClose()
    if (list.length) addImported(list, file.competition, replace)
  }
  const choose = (id: string, on: boolean) =>
    setReplace((r) => {
      const next = new Set(r)
      if (on) next.add(id)
      else next.delete(id)
      return next
    })
  return (
    <Modal
      title={single ? t('importExistsTitle') : t('importPick')}
      closeLabel={t('cancel')}
      onClose={onClose}
      footer={
        <>
          <button className="btn btn--ghost" type="button" onClick={onClose}>
            {t('cancel')}
          </button>
          <button className="btn btn--gold" type="button" disabled={!count} onClick={confirm}>
            <Icon name="check" /> {t('importSelected')}
          </button>
        </>
      }
    >
      {exists.size > 0 && <p className="note note--warn import-note">{t(single ? 'importExistsNoteOne' : 'importExistsNote')}</p>}
      {!single && (
        <label className="pick pick--all">
          <input type="checkbox" checked={count === picked.length} onChange={(e) => setPicked(picked.map(() => e.target.checked))} />{' '}
          {t('selectAll')}
        </label>
      )}
      <div className="pick-list">
        {file.matches.map((m, i) => (
          <div key={m.id} className={`pick-item ${exists.has(m.id) ? 'is-existing' : ''}`}>
            <label className="pick">
              {!single && (
                <input
                  type="checkbox"
                  checked={picked[i]}
                  onChange={(e) => setPicked(picked.map((x, k) => (k === i ? e.target.checked : x)))}
                />
              )}
              <span className="pick__name">{matchTitle(m)}</span>
              <span className="pick__meta">
                {t('questionsCount', { n: m.main.length })} · {t('backupCount', { n: m.backup.length })}
              </span>
              {exists.has(m.id) ? <span className="badge import-exists">{t('importExists')}</span> : <StatusBadge match={m} />}
            </label>
            {exists.has(m.id) && picked[i] && (
              <div className="pick-choice" role="radiogroup" aria-label={matchTitle(m)}>
                <button type="button" role="radio" className={`seg ${!replace.has(m.id) ? 'is-on' : ''}`} aria-checked={!replace.has(m.id)} onClick={() => choose(m.id, false)}>
                  {t('importAddNew')}
                </button>
                <button type="button" role="radio" className={`seg ${replace.has(m.id) ? 'is-on' : ''}`} aria-checked={replace.has(m.id)} onClick={() => choose(m.id, true)}>
                  {t('importReplace')}
                </button>
              </div>
            )}
          </div>
        ))}
      </div>
    </Modal>
  )
}

/** "Load from file": a backup or a single match, for example from another computer. */
export function ImportButton() {
  const input = useRef<HTMLInputElement>(null)
  const [pending, setPending] = useState<ImportedFile | null>(null)
  const onFile = async (file: File | undefined) => {
    if (!file) return
    try {
      const data = parseFile(await file.text())
      // Ask when there's a choice to make: several matches, or a match that is already in the app.
      if (data.matches.length > 1 || existingIds(data).size > 0) setPending(data)
      else addImported(data.matches, data.competition)
    } catch {
      showToast(t('importError'))
    }
    if (input.current) input.current.value = ''
  }
  return (
    <>
      <button className="btn btn--small" type="button" onClick={() => input.current?.click()}>
        {t('importFile')}
      </button>
      <input
        ref={input}
        type="file"
        accept=".json,application/json"
        hidden
        aria-label={t('importFile')}
        onChange={(e) => void onFile(e.target.files?.[0])}
      />
      {pending && <ImportPicker file={pending} onClose={() => setPending(null)} />}
    </>
  )
}
