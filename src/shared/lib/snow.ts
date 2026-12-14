/* Falling snow behind the page content (the Christmas theme). Light: about 30 frames a second, and none with reduced motion. */

interface Flake {
  x: number
  y: number
  r: number
  vy: number
  sway: number
  alpha: number
}

let canvas: HTMLCanvasElement | null = null
let raf = 0

export function startSnow() {
  if (canvas || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return
  const el = document.createElement('canvas')
  el.className = 'snow'
  el.setAttribute('aria-hidden', 'true')
  document.body.insertBefore(el, document.body.firstChild)
  const c2d = el.getContext('2d')
  if (!c2d) return
  canvas = el
  const big = document.body.classList.contains('display') // the audience screen gets more and bigger flakes
  let flakes: Flake[] = []
  let w = 0
  let h = 0
  let last = 0

  const make = (anyHeight: boolean): Flake => {
    const r = 1 + Math.random() * (big ? 3 : 2.2)
    return { x: Math.random() * w, y: anyHeight ? Math.random() * h : -10, r, vy: 0.3 + r * 0.25, sway: Math.random() * 6.28, alpha: 0.35 + Math.random() * 0.5 }
  }
  const resize = () => {
    w = el.width = window.innerWidth
    h = el.height = window.innerHeight
    const count = Math.round((w * h) / (big ? 16000 : 30000))
    flakes = Array.from({ length: Math.min(big ? 140 : 60, count) }, () => make(true))
  }
  const frame = (now: number) => {
    raf = requestAnimationFrame(frame)
    if (document.hidden || now - last < 33) return
    const dt = Math.min(3, (now - last) / 16.7)
    last = now
    c2d.clearRect(0, 0, w, h)
    c2d.fillStyle = '#ffffff'
    flakes.forEach((f, i) => {
      f.sway += 0.02 * dt
      f.y += f.vy * dt
      f.x += Math.sin(f.sway) * 0.4 * dt
      if (f.y > h + 10) flakes[i] = make(false)
      c2d.globalAlpha = f.alpha
      c2d.beginPath()
      c2d.arc(f.x, f.y, f.r, 0, 6.283)
      c2d.fill()
    })
    c2d.globalAlpha = 1
  }
  window.addEventListener('resize', resize)
  resize()
  raf = requestAnimationFrame(frame)
  stopSnow = () => {
    cancelAnimationFrame(raf)
    window.removeEventListener('resize', resize)
    el.remove()
    canvas = null
    stopSnow = () => {}
  }
}

/** Stop the snow (does nothing when it isn't falling). */
export let stopSnow = () => {}
