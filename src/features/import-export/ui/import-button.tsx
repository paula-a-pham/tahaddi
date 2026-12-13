import { useRef, useState } from 'react'
import { getCompetition, setCompetition } from '@/entities/competition'
import { StatusBadge, importMatches, matchTitle, type Match } from '@/entities/match'
import { t } from '@/shared/texts'
import { Icon, Modal, showToast } from '@/shared/ui'
import { parseFile, type ImportedFile } from '../model/files'
import './import.css'

function addImported(list: Match[], competition: string) {
  importMatches(list)
  if (competition && !getCompetition()) setCompetition(competition)
  showToast(t('importDone', { n: list.length }))
}

/** A file with several matches: choose which ones to load. */
function ImportPicker({ file, onClose }: { file: ImportedFile; onClose: () => void }) {
  const [picked, setPicked] = useState(() => file.matches.map(() => true))
  const count = picked.filter(Boolean).length
  const confirm = () => {
    const list = file.matches.filter((_, i) => picked[i])
    onClose()
    if (list.length) addImported(list, file.competition)
  }
  return (
    <Modal
      title={t('importPick')}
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
      <label className="pick pick--all">
        <input type="checkbox" checked={count === picked.length} onChange={(e) => setPicked(picked.map(() => e.target.checked))} />{' '}
        {t('selectAll')}
      </label>
      <div className="pick-list">
        {file.matches.map((m, i) => (
          <label key={m.id} className="pick">
            <input
              type="checkbox"
              checked={picked[i]}
              onChange={(e) => setPicked(picked.map((x, k) => (k === i ? e.target.checked : x)))}
            />
            <span className="pick__name">{matchTitle(m)}</span>
            <span className="pick__meta">
              {t('questionsCount', { n: m.main.length })} · {t('backupCount', { n: m.backup.length })}
            </span>
            <StatusBadge match={m} />
          </label>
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
      if (data.matches.length > 1) setPending(data)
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
