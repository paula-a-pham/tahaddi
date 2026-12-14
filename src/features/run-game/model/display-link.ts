import { create } from 'zustand'
import { useCompetitionStore } from '@/entities/competition'
import { useLookStore } from '@/entities/look'
import { useMatchesStore } from '@/entities/match'
import { setClockSound } from './clock'
import { setFxPlayer, useGameStore } from './store'
import type { FxName } from './types'
import { PING_TIMEOUT_MS, openChannel, type ToDisplay, type ToOrganizer } from '@/shared/display-protocol'
import { Fx, newId, playSound } from '@/shared/lib'
import { t } from '@/shared/texts'
import { showToast } from '@/shared/ui'
import { buildView } from './view'

/** off = closed; muted = open, but its sound isn't on yet (it needs one click); on = connected with sound. */
export type DisplayState = 'off' | 'muted' | 'on'

export const useDisplayStore = create<{ state: DisplayState }>(() => ({ state: 'off' }))

let channel: BroadcastChannel | null = null
let lastPing = 0
let displaySound = false
let displayWin: Window | null = null

const connected = () => Date.now() - lastPing < PING_TIMEOUT_MS
const hasSound = () => connected() && displaySound

function send(msg: ToDisplay) {
  channel?.postMessage(msg)
}

function publish() {
  send({
    type: 'view',
    view: buildView(
      useGameStore.getState().game,
      useMatchesStore.getState().matches,
      useCompetitionStore.getState().name,
      useLookStore.getState().look,
    ),
  })
}

function updateState() {
  const state: DisplayState = connected() ? (displaySound ? 'on' : 'muted') : 'off'
  if (useDisplayStore.getState().state !== state) useDisplayStore.setState({ state })
  setClockSound(!hasSound()) // the audience screen plays the ticks when it can
}

/** Effects: on the audience screen when it's open; on this screen otherwise (sound only if the audience screen has none). */
function playFx(name: FxName) {
  if (connected()) send({ type: 'fx', fx: { name, id: newId() } })
  if (!hasSound()) playSound(name)
  if (connected()) return
  if (name === 'correct') Fx.confetti(120)
  else if (name === 'winner') Fx.celebrate()
  else if (name === 'wrong' || name === 'timeout') {
    Fx.flash('bad')
    Fx.shake(document.querySelector('main'))
  }
}

/** Start the link (once, when the organizer page opens). */
export function startDisplayLink() {
  if (channel) return
  channel = openChannel()
  channel.onmessage = (e: MessageEvent<ToOrganizer>) => {
    if (e.data?.type !== 'ping') return
    const wasConnected = connected()
    lastPing = Date.now()
    displaySound = e.data.sound
    if (!wasConnected || e.data.hello) publish()
    updateState()
  }
  setFxPlayer(playFx)
  // Every change the audience may see is sent right away.
  useGameStore.subscribe(publish)
  useMatchesStore.subscribe(publish)
  useLookStore.subscribe(publish)
  let competitionTimer: ReturnType<typeof setTimeout> | undefined
  useCompetitionStore.subscribe(() => {
    clearTimeout(competitionTimer)
    competitionTimer = setTimeout(publish, 400)
  })
  setInterval(updateState, 1000)
  publish()
}

/** Open the audience screen in its own window (or bring it to the front). */
export function openDisplay() {
  if (displayWin && !displayWin.closed) {
    displayWin.focus()
    return
  }
  const w = window.open(`${import.meta.env.BASE_URL}display.html`, 'tahaddi-display', 'width=1280,height=720')
  if (!w) {
    showToast(t('popupBlocked'))
    return
  }
  displayWin = w
}
