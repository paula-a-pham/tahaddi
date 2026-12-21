import { useEffect, useRef, useState } from 'react'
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
  const isOpen = useRef(false)
  const closeAfterSync = useRef(false)
  useEffect(() => {
    isOpen.current = open
    if (!open) closeAfterSync.current = false
  }, [open])
  useEffect(() => {
    const stopAccount = useAccountStore.subscribe((s, before) => {
      // Once "add this device's matches to the account?" is answered, the account dialog under it closes too.
      if (before.askUpload !== null && s.askUpload === null) setOpen(false)
      // Just signed in from the dialog: it closes once the first sync is done.
      if (!before.userId && s.userId && isOpen.current) closeAfterSync.current = true
    })
    const stopSync = useSyncStore.subscribe((s, before) => {
      const done = before.status === 'syncing' && (s.status === 'synced' || s.status === 'waiting' || s.status === 'full')
      if (done && closeAfterSync.current) setOpen(false)
    })
    return () => {
      stopAccount()
      stopSync()
    }
  }, [])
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
