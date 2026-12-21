import { useId, useState, type FormEvent, type ReactNode } from 'react'
import { formatDate } from '@/shared/lib'
import { t } from '@/shared/texts'
import { Icon, Modal, showToast } from '@/shared/ui'
import { resendActivation, sendPasswordReset, signIn, signOut, signUp, syncNow, useAccountStore, type AccountError } from '../model/account'
import { useSyncStore } from '../model/sync'

const MIN_PASSWORD = 8

function ErrorLine({ error }: { error: AccountError | 'short' | null }) {
  return error ? (
    <p className="note note--warn account__error" role="alert">
      {t(`err_${error}`)}
    </p>
  ) : null
}

/** The account dialog's frame. Each view puts its own buttons in the bottom bar. */
function Frame({ onClose, footer, children }: { onClose: () => void; footer: ReactNode; children: ReactNode }) {
  return (
    <Modal title={t('account')} icon="person" closeLabel={t('close')} onClose={onClose} footer={footer}>
      {children}
    </Modal>
  )
}

/** Signed out: sign in, make an account, or get a "set a new password" link. */
function SignedOut({ onClose }: { onClose: () => void }) {
  const formId = useId()
  const [mode, setMode] = useState<'in' | 'up' | 'reset'>('in')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<AccountError | 'short' | null>(null)
  const [sent, setSent] = useState(false)
  // The activation link was emailed (after making an account, or when signing in before confirming).
  const [confirm, setConfirm] = useState(false)

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setError(null)
    if (mode === 'up' && password.length < MIN_PASSWORD) return setError('short')
    setBusy(true)
    const err = mode === 'in' ? await signIn(email.trim(), password) : mode === 'up' ? await signUp(email.trim(), password) : await sendPasswordReset(email.trim())
    setBusy(false)
    if (err === 'confirm') setConfirm(true)
    else if (err) setError(err)
    else if (mode === 'reset') setSent(true)
  }

  const resend = async () => {
    setBusy(true)
    const err = await resendActivation(email.trim())
    setBusy(false)
    if (err) setError(err)
    else {
      setError(null)
      setConfirm(true)
      showToast(t('linkResent'))
    }
  }

  if (mode === 'reset') {
    return (
      <Frame
        onClose={onClose}
        footer={
          <>
            <button className="btn btn--ghost" type="button" onClick={() => setMode('in')}>
              {t('backToSignIn')}
            </button>
            <button className="btn btn--gold" type="submit" form={formId} disabled={busy}>
              {t('resetSend')}
            </button>
          </>
        }
      >
        <form id={formId} className="account" onSubmit={submit}>
          <h3 className="account__title">{t('resetTitle')}</h3>
          <label className="field">
            <span>{t('email')}</span>
            <input type="email" dir="ltr" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
          </label>
          <ErrorLine error={error} />
          {sent && <p className="note note--ok">{t('resetSent')}</p>}
        </form>
      </Frame>
    )
  }

  return (
    <Frame
      onClose={onClose}
      footer={
        <>
          {mode === 'in' && (
            <button className="btn btn--ghost" type="button" onClick={() => (setMode('reset'), setError(null))}>
              {t('forgotPassword')}
            </button>
          )}
          <button className="btn btn--gold" type="submit" form={formId} disabled={busy}>
            {t(mode === 'in' ? 'signInButton' : 'signUpButton')}
          </button>
        </>
      }
    >
      <form id={formId} className="account" onSubmit={submit}>
        <div className="account__tabs" role="group">
          {(['in', 'up'] as const).map((m) => (
            <button key={m} type="button" className={`seg ${mode === m ? 'is-on' : ''}`} aria-pressed={mode === m} onClick={() => (setMode(m), setError(null))}>
              {t(m === 'in' ? 'signInTab' : 'signUpTab')}
            </button>
          ))}
        </div>
        <label className="field">
          <span>{t('email')}</span>
          <input type="email" dir="ltr" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
        </label>
        <label className="field">
          <span>{t(mode === 'up' ? 'passwordNew' : 'password')}</span>
          <input
            type="password"
            dir="ltr"
            autoComplete={mode === 'up' ? 'new-password' : 'current-password'}
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </label>
        <ErrorLine error={error} />
        {confirm && (
          <p className="note note--ok" role="status">
            {t('confirmSent', { email: email.trim() })}
          </p>
        )}
        {(confirm || error === 'notConfirmed') && (
          <div>
            <button className="btn btn--small" type="button" disabled={busy} onClick={() => void resend()}>
              {t('resendLink')}
            </button>
          </div>
        )}
      </form>
    </Frame>
  )
}

/** Signed in: rows with the email, the sync state and the last sync; syncing and signing out in the bottom bar. */
function SignedIn({ onClose }: { onClose: () => void }) {
  const email = useAccountStore((s) => s.email)
  const { status, lastSync } = useSyncStore()
  const [waiting, setWaiting] = useState(false)
  const out = async (force: boolean) => {
    if ((await signOut(force)) === 'waiting') setWaiting(true)
    else onClose()
  }
  return (
    <Frame
      onClose={onClose}
      footer={
        <>
          <button className="btn btn--ghost btn--danger account__out" type="button" onClick={() => void out(waiting)}>
            {waiting ? t('signOutAnyway') : t('signOut')}
          </button>
          <button className="btn btn--gold" type="button" disabled={status === 'syncing'} onClick={() => void syncNow()}>
            <Icon name="sync" /> {t('syncNow')}
          </button>
        </>
      }
    >
      <dl className="account__rows">
        <div className="account__row">
          <dt>{t('accountEmail')}</dt>
          <dd dir="ltr">{email}</dd>
        </div>
        <div className="account__row">
          <dt>{t('syncRow')}</dt>
          <dd>
            <span className={`account__sync account__sync--${status}`}>{t(`sync_${status}`)}</span>
          </dd>
        </div>
        <div className="account__row">
          <dt>{t('lastSync')}</dt>
          <dd>{lastSync ? formatDate(lastSync) : '—'}</dd>
        </div>
      </dl>
      {waiting && <p className="note note--warn account__waiting">{t('signOutWaiting')}</p>}
    </Frame>
  )
}

/** The account dialog (from the top bar). */
export function AccountDialog({ onClose }: { onClose: () => void }) {
  const userId = useAccountStore((s) => s.userId)
  return userId ? <SignedIn onClose={onClose} /> : <SignedOut onClose={onClose} />
}

