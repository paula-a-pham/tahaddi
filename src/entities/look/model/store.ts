import { create } from 'zustand'
import { db, markSettingsChanged, onOtherTabs, tellOtherTabs } from '@/shared/db'
import { t } from '@/shared/texts'
import { showToast } from '@/shared/ui'
import { DEFAULT_LOOK, normalizeLook, type Look } from './types'

const KEY = 'look'

export const useLookStore = create<{ look: Look }>(() => ({ look: DEFAULT_LOOK }))

export const getLook = () => useLookStore.getState().look

/** The look as saved in the device's storage (another tab may have changed it). */
export async function readSavedLook() {
  const row = await db.values.get(KEY)
  return normalizeLook(row?.value)
}

export async function loadLook() {
  useLookStore.setState({ look: await readSavedLook() })
}

/** Another tab changed the look: show it here too. */
export function followLookInOtherTabs() {
  onOtherTabs((news) => {
    if (news.kind === 'all' || (news.kind === 'value' && news.key === KEY)) void loadLook()
  })
}

/** Change the look. `fromAccount`: it came from the account, so it isn't uploaded again. */
export function updateLook(change: Partial<Look>, fromAccount = false) {
  const look = { ...getLook(), ...change }
  useLookStore.setState({ look })
  db.values.put({ key: KEY, value: look }).then(
    () => tellOtherTabs({ kind: 'value', key: KEY }),
    () => showToast(t('storageFull')),
  )
  if (!fromAccount) markSettingsChanged()
}
