/*
 * Light visual effects, safe for slow computers:
 * confetti on one canvas (stops itself when done), a colored screen flash, and a shake.
 * Their styles (.fx-canvas, .fx-flash, .shake) are in app/styles/base.css.
 */
const COLORS = ['#f5c542', '#4ade80', '#60a5fa', '#f472b6', '#fb923c', '#a78bfa']
const MAX_PARTS = 360
const reduced = () => !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

interface Part {
  x: number
  y: number
  vx: number
  vy: number
  size: number
  rot: number
  vr: number
  color: string
}

let canvas: HTMLCanvasElement | null = null
let c2d: CanvasRenderingContext2D | null = null
let parts: Part[] = []
let raf = 0
let last = 0

function ensureCanvas() {
  if (!canvas) {
    canvas = document.createElement('canvas')
    canvas.className = 'fx-canvas'
    canvas.setAttribute('aria-hidden', 'true')
    document.body.appendChild(canvas)
    c2d = canvas.getContext('2d')
  }
  if (!raf) {
    canvas.width = window.innerWidth
    canvas.height = window.innerHeight
  }
}

function spawn(count: number) {
  if (!canvas) return
  const w = canvas.width
  const h = canvas.height
  const sx = w / 1280
  const sy = h / 720
  for (let i = 0; i < count && parts.length < MAX_PARTS; i++) {
    const fromLeft = i % 2 === 0
    parts.push({
      x: fromLeft ? 0 : w,
      y: h * 0.8,
      vx: (fromLeft ? 1 : -1) * (3 + Math.random() * 10) * sx,
      vy: -(9 + Math.random() * 11) * sy,
      size: 7 + Math.random() * 8,
      rot: Math.random() * 6.28,
      vr: (Math.random() - 0.5) * 0.3,
      color: COLORS[i % COLORS.length],
    })
  }
}

function frame(now: number) {
  if (!canvas || !c2d) return
  const dt = Math.min(3, (now - last) / 16.67 || 1)
  last = now
  c2d.setTransform(1, 0, 0, 1, 0, 0)
  c2d.clearRect(0, 0, canvas.width, canvas.height)
  for (let i = parts.length - 1; i >= 0; i--) {
    const p = parts[i]
    p.vy += 0.32 * dt
    p.vx *= Math.pow(0.985, dt)
    p.x += p.vx * dt
    p.y += p.vy * dt
    p.rot += p.vr * dt
    if (p.y > canvas.height + 30) {
      parts.splice(i, 1)
      continue
    }
    const cos = Math.cos(p.rot)
    const sin = Math.sin(p.rot)
    c2d.setTransform(cos, sin, -sin, cos, p.x, p.y)
    c2d.fillStyle = p.color
    c2d.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2)
  }
  if (parts.length) {
    raf = requestAnimationFrame(frame)
  } else {
    raf = 0
    c2d.setTransform(1, 0, 0, 1, 0, 0)
    c2d.clearRect(0, 0, canvas.width, canvas.height)
  }
}

function confetti(count = 140) {
  ensureCanvas()
  spawn(reduced() ? Math.round(count / 4) : count)
  if (!raf) {
    last = performance.now()
    raf = requestAnimationFrame(frame)
  }
}

function celebrate() {
  confetti(150)
  setTimeout(() => confetti(150), 700)
  setTimeout(() => confetti(150), 1400)
}

function flash(kind: 'good' | 'bad' | 'gold') {
  const el = document.createElement('div')
  el.className = `fx-flash fx-flash--${kind}`
  el.setAttribute('aria-hidden', 'true')
  document.body.appendChild(el)
  setTimeout(() => el.remove(), 900)
}

function shake(el: Element | null) {
  if (!el) return
  el.classList.remove('shake')
  void (el as HTMLElement).offsetWidth // restart the animation
  el.classList.add('shake')
}

export const Fx = { confetti, celebrate, flash, shake }
