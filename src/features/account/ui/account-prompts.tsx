import { useState, type FormEvent } from 'react'
import { t } from '@/shared/texts'
import { Modal, askConfirm, showToast } from '@/shared/ui'
import { answerUpload, setNewPassword, useAccountStore, type AccountError } from '../model/account'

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
  if (askUpload !== null) return <UploadQuestion count={askUpload} />
  if (recovering) return <NewPassword />
  return null
}
