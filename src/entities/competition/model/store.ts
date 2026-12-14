import { create } from 'zustand'
import { db, markSettingsChanged } from '@/shared/db'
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

/** Change the name. `fromAccount`: it came from the account, so it isn't uploaded again. */
export function setCompetition(name: string, fromAccount = false) {
  useCompetitionStore.setState({ name })
  db.values.put({ key: KEY, value: name }).catch(() => showToast(t('storageFull')))
  if (!fromAccount) markSettingsChanged()
}
