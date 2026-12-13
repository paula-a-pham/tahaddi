import { create } from 'zustand'
import { db } from '@/shared/db'
import { t } from '@/shared/texts'
import { showToast } from '@/shared/ui'

const KEY = 'competition'

/** This year's competition name (shown under the app name and on the audience screen). */
export const useCompetitionStore = create<{ name: string }>(() => ({ name: '' }))

export const getCompetition = () => useCompetitionStore.getState().name

export async function loadCompetition() {
  const row = await db.values.get(KEY)
  useCompetitionStore.setState({ name: typeof row?.value === 'string' ? row.value : '' })
}

export function setCompetition(name: string) {
  useCompetitionStore.setState({ name })
  db.values.put({ key: KEY, value: name }).catch(() => showToast(t('storageFull')))
}
