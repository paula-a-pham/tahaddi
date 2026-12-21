import { useMemo, useState, type FormEvent } from 'react'
import { ACCOUNT_MATCH_LIMIT, StatusBadge, matchTitle, type Match } from '@/entities/match'
import { t } from '@/shared/texts'
import { Modal, askConfirm, showToast } from '@/shared/ui'
import {
  answerUpload,
  cancelSignIn,
  keepMatches,
  setNewPassword,
  totalMatches,
  useAccountStore,
  type AccountError,
  type UploadAsk,
} from '../model/account'

/** Signed in on a device with matches made without an account: add them to the account? */
function UploadQuestion({ count }: { count: number }) {
  const [busy, setBusy] = useState(false)
  const answer = async (add: boolean) => {
    if (!add && !(await askConfirm({ title: t('uploadNoConfirmTitle'), text: t('uploadNoConfirm'), yes: t('delete') }))) return
    setBusy(true)
    await answerUpload(add)
  }
  return (
    <Modal
      title={t('uploadTitle')}
      icon="person"
      closeLabel={t('uploadYes')}
      onClose={() => void answer(true)}
      canCloseOutside={() => false}
      footer={
        <>
          <button className="btn btn--ghost btn--danger" type="button" disabled={busy} onClick={() => void answer(false)}>
            {t('uploadNo')}
          </button>
          <button className="btn btn--gold" type="button" disabled={busy} onClick={() => void answer(true)}>
            {t('uploadYes')}
          </button>
        </>
      }
    >
      <p>{t('uploadText', { n: count })}</p>
    </Modal>
  )
}

/**
 * Signed in on a device whose matches don't all fit in the account with the account's own:
 * choose which to keep (at most the limit). The others are deleted, from the device and the account.
 */
function KeepPicker({ ask }: { ask: UploadAsk }) {
  const max = ACCOUNT_MATCH_LIMIT
  const items = useMemo(() => {
    const inAccount = new Set(ask.account.map((m) => m.id))
    const byNumber = (a: Match, b: Match) => a.number - b.number
    return [
      ...[...ask.account].sort(byNumber).map((m) => ({ m, inAccount: true })),
      ...ask.local
        .filter((m) => !inAccount.has(m.id))
        .sort(byNumber)
        .map((m) => ({ m, inAccount: false })),
    ]
  }, [ask])
  const [keep, setKeep] = useState<ReadonlySet<string>>(new Set())
  const [busy, setBusy] = useState(false)
  const first = items.slice(0, max).map((i) => i.m.id)
  const firstPicked = keep.size === first.length && first.every((id) => keep.has(id))
  const pick = (id: string, on: boolean) =>
    setKeep((k) => {
      const next = new Set(k)
      if (on) next.add(id)
      else next.delete(id)
      return next
    })
  const save = async () => {
    const yes = await askConfirm({ title: t('keepConfirmTitle'), text: t('keepConfirm', { n: items.length - keep.size }), yes: t('keepConfirmYes') })
    if (!yes) return
    setBusy(true)
    await keepMatches(keep)
  }
  const local = items.length - ask.account.length
  return (
    <Modal
      title={t('keepTitle')}
      icon="person"
      className="modal--keep"
      closeLabel={t('cancelSignIn')}
      onClose={() => void cancelSignIn()}
      canCloseOutside={() => false}
      footer={
        <>
          <button className="btn btn--ghost" type="button" disabled={busy} onClick={() => void cancelSignIn()}>
            {t('cancelSignIn')}
          </button>
          <button className="btn btn--gold" type="button" disabled={busy || !keep.size} onClick={() => void save()}>
            {t('keepSave')}
          </button>
        </>
      }
    >
      <p className="keep__text">{t('keepText', { max, n: items.length, a: ask.account.length, l: local })}</p>
      <label className="keep-row keep-row--all">
        <input type="checkbox" checked={firstPicked} onChange={(e) => setKeep(new Set(e.target.checked ? first : []))} />
        <span className="keep-row__name">{t('keepFirst', { max })}</span>
      </label>
      <p className="keep__count" aria-live="polite">
        {t('keepCount', { n: keep.size, max })}
      </p>
      <div className="keep-list">
        {items.map(({ m, inAccount }) => (
          <label key={m.id} className="keep-row">
            <input type="checkbox" checked={keep.has(m.id)} disabled={!keep.has(m.id) && keep.size >= max} onChange={(e) => pick(m.id, e.target.checked)} />
            <span className="keep-row__name">{matchTitle(m)}</span>
            <span className="keep-row__tags">
              <StatusBadge match={m} />
              <span className={`keep-row__where ${inAccount ? 'is-account' : ''}`}>{t(inAccount ? 'inAccount' : 'onDevice')}</span>
            </span>
          </label>
        ))}
      </div>
    </Modal>
  )
}

/** Back from the "forgot password" email: choose a new password. */
function NewPassword() {
  const [password, setPassword] = useState('')
  const [error, setError] = useState<AccountError | 'short' | null>(null)
  const save = async (e: FormEvent) => {
    e.preventDefault()
    if (password.length < 8) return setError('short')
    const err = await setNewPassword(password)
    if (err) setError(err)
    else showToast(t('passwordSaved'))
  }
  return (
    <Modal
      title={t('newPasswordTitle')}
      icon="person"
      closeLabel={t('cancel')}
      onClose={() => useAccountStore.setState({ recovering: false })}
      footer={
        <button className="btn btn--gold" type="submit" form="new-password">
          {t('newPasswordSave')}
        </button>
      }
    >
      <form id="new-password" className="account" onSubmit={save}>
        <label className="field">
          <span>{t('passwordNew')}</span>
          <input type="password" dir="ltr" autoComplete="new-password" required autoFocus value={password} onChange={(e) => setPassword(e.target.value)} />
        </label>
        {error && (
          <p className="note note--warn" role="alert">
            {t(`err_${error}`)}
          </p>
        )}
      </form>
    </Modal>
  )
}

/** Questions the account asks on its own (shown over any screen). */
export function AccountPrompts() {
  const { askUpload, recovering } = useAccountStore()
  if (askUpload !== null)
    return totalMatches(askUpload) > ACCOUNT_MATCH_LIMIT ? <KeepPicker ask={askUpload} /> : <UploadQuestion count={askUpload.local.length} />
  if (recovering) return <NewPassword />
  return null
}
