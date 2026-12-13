import { useEffect } from 'react'
import { playSound } from '@/shared/lib'
import { finishReveal, timeOut } from './rules'
import { applyRule, getGame } from './store'

let soundOn = true

/** Whether this screen plays the ticks and beeps (off while the audience screen plays them). */
export function setClockSound(on: boolean) {
  soundOn = on
}

/**
 * The game's clock, on any screen: ends the question when time runs out, ends the 3-2-1 countdown,
 * and ticks in the last 10 seconds.
 */
export function useGameClock() {
  useEffect(() => {
    let lastTick: number | null = null
    let lastBeep: number | null = null
    const id = setInterval(() => {
      const g = getGame()
      const gq = g?.q
      if (!g || !gq) return
      const now = Date.now()
      if (g.phase === 'question' && gq.running) {
        const ms = gq.endsAt - now
        if (ms <= 0) return applyRule((x) => timeOut(x))
        const sec = Math.ceil(ms / 1000)
        if (sec <= 10 && sec !== lastTick) {
          lastTick = sec
          if (soundOn) playSound('tick')
        }
      } else if (g.phase === 'reveal') {
        const left = Math.ceil((gq.revealAt - now) / 1000)
        if (left <= 0) return applyRule((x) => finishReveal(x, now))
        if (left !== lastBeep) {
          lastBeep = left
          if (soundOn) playSound('beep')
        }
      } else {
        lastTick = null
        lastBeep = null
      }
    }, 200)
    return () => clearInterval(id)
  }, [])
}
