import { create } from 'zustand'
import { db, markSettingsChanged } from '@/shared/db'
import { t } from '@/shared/texts'
import { showToast } from '@/shared/ui'
import { DEFAULT_LOOK, normalizeLook, type Look } from './types'

const KEY = 'look'

export const useLookStore = create<{ look: Look }>(() => ({ look: DEFAULT_LOOK }))

export const getLook = () => useLookStore.getState().look

export async function loadLook() {
  const row = await db.values.get(KEY)
  useLookStore.setState({ look: normalizeLook(row?.value) })
}

/** Change the look. `fromAccount`: it came from the account, so it isn't uploaded again. */
export function updateLook(change: Partial<Look>, fromAccount = false) {
  const look = { ...getLook(), ...change }
  useLookStore.setState({ look })
  db.values.put({ key: KEY, value: look }).catch(() => showToast(t('storageFull')))
  if (!fromAccount) markSettingsChanged()
}
