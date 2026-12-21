import { useEffect, useState } from 'react'
import { t } from '@/shared/texts'
import { Icon } from '@/shared/ui'
import { useAccountStore } from '../model/account'
import { useSyncStore } from '../model/sync'
import { AccountDialog } from './account-dialog'
import { AccountPrompts } from './account-prompts'
import './account.css'

/** The account button in the top bar; its dot shows the sync: green saved, orange waiting, red failed. */
export function AccountButton() {
  const enabled = useAccountStore((s) => s.enabled)
  const signedIn = useAccountStore((s) => !!s.userId)
  const status = useSyncStore((s) => s.status)
  const [open, setOpen] = useState(false)
  // Once "add this device's matches to the account?" is answered, the account dialog under it closes too.
  useEffect(
    () =>
      useAccountStore.subscribe((s, before) => {
        if (before.askUpload !== null && s.askUpload === null) setOpen(false)
      }),
    [],
  )
  if (!enabled) return null
  const label = `${t('account')} — ${t(`sync_${signedIn ? status : 'off'}`)}`
  return (
    <>
      <button className={`icon-btn account-btn account-btn--${signedIn ? status : 'off'}`} type="button" title={label} aria-label={label} onClick={() => setOpen(true)}>
        <Icon name="person" />
        {signedIn && <i className="account-btn__dot" />}
      </button>
      {open && <AccountDialog onClose={() => setOpen(false)} />}
      <AccountPrompts />
    </>
  )
}
