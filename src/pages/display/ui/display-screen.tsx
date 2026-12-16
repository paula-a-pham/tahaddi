import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { PING_EVERY_MS, openChannel, type ToDisplay, type ToOrganizer, type View, type ViewFxName } from '@/shared/display-protocol'
import { Fx, isLargeScreen, isSoundUnlocked, playSound, unlockSound } from '@/shared/lib'
import { BrandMark, appNameOf, applyLook, normalizeLook } from '@/entities/look'
import { t } from '@/shared/texts'
import { refit } from './fit'
import { Idle } from './idle'
import { MatchView } from './match-view'
import './display.css'
import './christmas.css'

function runFx(name: ViewFxName, root: HTMLElement | null) {
  playSound(name)
  if (name === 'correct') {
    Fx.confetti(170)
    Fx.flash('good')
  } else if (name === 'winner') {
    Fx.celebrate()
    Fx.flash('gold')
  } else if (name === 'wrong' || name === 'timeout') {
    Fx.flash('bad')
    Fx.shake(root)
  } else if (name === 'tie') {
    Fx.flash('gold')
  }
}

/** Ticks in the last 10 seconds and the 3-2-1 beeps, from the view's timer. */
function useTicks(view: View | null) {
  const viewRef = useRef(view)
  useEffect(() => {
    viewRef.current = view
  })
  useEffect(() => {
    let lastTick: number | null = null
    let lastBeep: number | null = null
    const id = setInterval(() => {
      const v = viewRef.current
      if (!v || v.phase === 'idle' || !v.q) return
      const now = Date.now()
      if (v.phase === 'question' && v.q.timer.running) {
        const sec = Math.ceil((v.q.timer.endsAt - now) / 1000)
        if (sec > 0 && sec <= 10 && sec !== lastTick) {
          lastTick = sec
          playSound('tick')
        }
      } else if (v.phase === 'reveal') {
        const left = Math.min(3, Math.max(1, Math.ceil((v.q.revealAt - now) / 1000)))
        if (left !== lastBeep) {
          lastBeep = left
          playSound('beep')
        }
      } else {
        lastTick = null
        lastBeep = null
      }
    }, 200)
    return () => clearInterval(id)
  }, [])
}

function enterFullscreen() {
  document.documentElement.requestFullscreen?.().catch(() => {})
}

/** The audience screen, on a computer with a large screen; on a phone or tablet, a note instead. */
export function DisplayScreen() {
  return isLargeScreen() ? <AudienceScreen /> : <NotHere />
}

/** Opened on a phone or tablet: matches are shown from a computer connected to a large screen. */
function NotHere() {
  useEffect(() => {
    document.title = `${t('appName')} — ${t('audience')}`
  }, [])
  return (
    <main className="start start--note">
      <div className="start__box">
        <div className="start__icon">
          <BrandMark logo={null} />
        </div>
        <h1>{t('displayOnLargeScreen')}</h1>
        <p>{t('displayOnLargeScreenSub')}</p>
      </div>
    </main>
  )
}

/** The audience screen: no controls; it shows what the organizer sends. */
function AudienceScreen() {
  const [view, setView] = useState<View | null>(null)
  const [started, setStarted] = useState(false)
  const root = useRef<HTMLElement>(null)
  const channel = useRef<BroadcastChannel | null>(null)
  const lastFx = useRef<string | null>(null)

  useEffect(() => {
    const ch = openChannel()
    channel.current = ch
    const ping = (hello: boolean) => ch.postMessage({ type: 'ping', hello, sound: isSoundUnlocked() } satisfies ToOrganizer)
    ch.onmessage = (e: MessageEvent<ToDisplay>) => {
      const d = e.data
      if (d?.type === 'view') setView(d.view)
      else if (d?.type === 'fx' && d.fx.id !== lastFx.current) {
        lastFx.current = d.fx.id
        runFx(d.fx.name, root.current)
      }
    }
    ping(true)
    const id = setInterval(() => ping(false), PING_EVERY_MS)
    return () => {
      clearInterval(id)
      ch.close()
    }
  }, [])

  useTicks(view)

  // Shrink long texts until everything fits; again when the window changes size or the font finishes loading.
  useLayoutEffect(() => {
    if (root.current) refit(root.current)
  })
  useEffect(() => {
    const again = () => root.current && refit(root.current)
    window.addEventListener('resize', again)
    document.fonts?.ready.then(again)
    document.fonts?.addEventListener?.('loadingdone', again)
    return () => {
      window.removeEventListener('resize', again)
      document.fonts?.removeEventListener?.('loadingdone', again)
    }
  }, [])

  // The pointer hides after 2.5 s without moving; a double click toggles full screen.
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>
    const onMove = () => {
      document.body.classList.remove('hide-cursor')
      clearTimeout(timer)
      timer = setTimeout(() => document.body.classList.add('hide-cursor'), 2500)
    }
    const onDouble = () => (document.fullscreenElement ? document.exitFullscreen() : enterFullscreen())
    document.addEventListener('mousemove', onMove)
    document.addEventListener('dblclick', onDouble)
    return () => {
      document.removeEventListener('mousemove', onMove)
      document.removeEventListener('dblclick', onDouble)
    }
  }, [])

  // The audience screen looks like the organizer's (theme, main color, logo).
  const lookKey = JSON.stringify(view?.look ?? null)
  useEffect(() => {
    applyLook(normalizeLook(JSON.parse(lookKey)))
  }, [lookKey])

  const brand = view?.competition || appNameOf(normalizeLook(view?.look))
  useEffect(() => {
    document.title = `${brand} — ${t('audience')}`
  }, [brand])

  return (
    <>
      <main className="screen" ref={root}>
        {!view || view.phase === 'idle' ? <Idle view={view?.phase === 'idle' ? view : null} /> : <MatchView view={view} />}
      </main>
      {/* One click is needed so the browser allows sound (and full screen). */}
      {!started && (
        <div
          className="start"
          role="button"
          tabIndex={0}
          onClick={() => {
            unlockSound()
            enterFullscreen()
            setStarted(true)
            setTimeout(() => channel.current?.postMessage({ type: 'ping', hello: false, sound: isSoundUnlocked() } satisfies ToOrganizer), 300)
          }}
        >
          <div className="start__box">
            <div className="start__icon">
              <BrandMark logo={view?.look.logo ?? null} />
            </div>
            <div className="start__brand" dir="auto">
              {brand}
            </div>
            <h1>{t('clickToStart')}</h1>
            <p>{t('clickToStartSub')}</p>
          </div>
        </div>
      )}
    </>
  )
}
