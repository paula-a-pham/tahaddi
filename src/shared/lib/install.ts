import { create } from 'zustand'

/** The browser's install offer (Chrome, Edge, Android). */
interface InstallPromptEvent extends Event {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

/**
 * installed: running as the installed app; available: the browser offers an install button;
 * ios: Safari on iPhone/iPad (install by hand from the Share menu); other: install from the browser's menu.
 */
export type InstallState = 'installed' | 'available' | 'ios' | 'other'

const isInstalled = () =>
  window.matchMedia?.('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true
const isIos = () => /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)

let offer: InstallPromptEvent | null = null

export const useInstallStore = create<{ state: InstallState }>(() => ({
  state: isInstalled() ? 'installed' : isIos() ? 'ios' : 'other',
}))

/** Listen for the browser's install offer (call once, when the app starts). */
export function watchInstall() {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault() // show our own button instead of the browser's banner
    offer = e as InstallPromptEvent
    useInstallStore.setState({ state: 'available' })
  })
  window.addEventListener('appinstalled', () => {
    offer = null
    useInstallStore.setState({ state: 'installed' })
  })
}

/** Show the browser's install dialog. */
export async function installApp() {
  if (!offer) return
  await offer.prompt()
  const { outcome } = await offer.userChoice
  offer = null
  useInstallStore.setState({ state: outcome === 'accepted' ? 'installed' : 'other' })
}
