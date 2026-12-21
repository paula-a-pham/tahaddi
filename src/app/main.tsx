import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/cairo'
import './styles/base.css'
import './styles/organizer.css'
import './styles/christmas.css'
import { followCompetitionInOtherTabs, loadCompetition } from '@/entities/competition'
import { startAccount } from '@/features/account'
import { applyLook, followLookInOtherTabs, loadLook, useLookStore } from '@/entities/look'
import { dropIfEmpty, flushSaves, followMatchesInOtherTabs, loadMatches } from '@/entities/match'
import { loadGame, startDisplayLink } from '@/features/run-game'
import { unlockSound, watchInstall } from '@/shared/lib'
import { t } from '@/shared/texts'
import { showToast } from '@/shared/ui'
import { registerSW } from 'virtual:pwa-register'
import { onRouteChange } from '@/shared/router'
import { App } from './app'

// Leaving the editor of a new match without writing anything: don't keep it.
onRouteChange((from, to) => {
  if (from.name === 'editor' && !(to.name === 'editor' && to.id === from.id)) dropIfEmpty(from.id)
})
// Save what is still waiting when the page is hidden or closed.
addEventListener('pagehide', flushSaves)
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') flushSaves()
})

// Works without internet: the files are saved on the device. A new version is used the next time the app opens.
registerSW({
  onOfflineReady: () => showToast(t('offlineReady')),
  onNeedRefresh: () => showToast(t('updateReady')),
})
watchInstall()

// Browsers play sound only after the first click.
document.addEventListener('pointerdown', unlockSound)

const root = createRoot(document.getElementById('root')!)

// Read the saved data first, so the first screen already shows it.
Promise.all([loadMatches(), loadCompetition(), loadGame(), loadLook()]).finally(() => {
  applyLook(useLookStore.getState().look)
  useLookStore.subscribe((s) => applyLook(s.look))
  // Another tab of the app changed something: show it here too.
  followMatchesInOtherTabs()
  followCompetitionInOtherTabs()
  followLookInOtherTabs()
  startDisplayLink()
  void startAccount()
  root.render(
    <StrictMode>
      <App />
    </StrictMode>,
  )
})
