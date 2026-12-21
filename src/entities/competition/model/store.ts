import { create } from 'zustand'
import { db, markSettingsChanged, onOtherTabs, tellOtherTabs } from '@/shared/db'
import { t } from '@/shared/texts'
import { showToast } from '@/shared/ui'

const KEY = 'competition'

/** This year's competition name (shown under the app name and on the audience screen). */
export const useCompetitionStore = create<{ name: string }>(() => ({ name: '' }))

export const getCompetition = () => useCompetitionStore.getState().name

/** The name as saved in the device's storage (another tab may have changed it). */
export async function readSavedCompetition() {
  const row = await db.values.get(KEY)
  return typeof row?.value === 'string' ? row.value : ''
}

export async function loadCompetition() {
  useCompetitionStore.setState({ name: await readSavedCompetition() })
}

/** Another tab changed the name: show it here too. */
export function followCompetitionInOtherTabs() {
  onOtherTabs((news) => {
    if (news.kind === 'all' || (news.kind === 'value' && news.key === KEY)) void loadCompetition()
  })
}

/** Change the name. `fromAccount`: it came from the account, so it isn't uploaded again. */
export function setCompetition(name: string, fromAccount = false) {
  useCompetitionStore.setState({ name })
  db.values.put({ key: KEY, value: name }).then(
    () => tellOtherTabs({ kind: 'value', key: KEY }),
    () => showToast(t('storageFull')),
  )
  if (!fromAccount) markSettingsChanged()
}
