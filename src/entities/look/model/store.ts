import { create } from 'zustand'
import { db } from '@/shared/db'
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

export function updateLook(change: Partial<Look>) {
  const look = { ...getLook(), ...change }
  useLookStore.setState({ look })
  db.values.put({ key: KEY, value: look }).catch(() => showToast(t('storageFull')))
}
