/*
 * Sounds.
 * - correct / wrong: each time one is picked at random from the built-in (synthesized) sounds AND the files below.
 *   Every sound plays once before any repeats, and the same sound never plays twice in a row.
 * - Everything else (ticks, beeps, winner…) is synthesized with the Web Audio API.
 * - A file that fails to load is skipped, so there is always sound.
 * Browsers allow sound only after the first click on the page (see unlock()).
 * To add a sound: put the file in public/sounds and add its name here.
 */
import { playChristmas } from './sound-christmas'

const SOUND_FILES: Partial<Record<SoundName, string[]>> = {
  correct: ['correct-1.mp3', 'correct-2.mp3'],
  wrong: ['wrong-1.mp3', 'wrong-2.mp3'],
}

export type SoundName = 'tick' | 'beep' | 'open' | 'start' | 'help' | 'reveal' | 'correct' | 'wrong' | 'timeout' | 'tie' | 'winner'

interface FileItem {
  ok: boolean
  data: ArrayBuffer | null
  buffer: AudioBuffer | null
  decoding: boolean
  audio: HTMLAudioElement | null
}

type Synth = (c: AudioContext) => void

let ctx: AudioContext | null = null
const pools: Partial<Record<SoundName, FileItem[]>> = {}
let filesStarted = false

function getCtx(): AudioContext | null {
  if (!ctx) {
    try {
      ctx = new AudioContext()
    } catch {
      return null
    }
  }
  return ctx
}

function decode(item: FileItem) {
  if (item.buffer || item.decoding || !item.data || !ctx) return
  item.decoding = true
  // slice(): decodeAudioData takes the bytes; keep a copy in case it fails.
  ctx.decodeAudioData(item.data.slice(0)).then(
    (buf) => {
      item.buffer = buf
      item.decoding = false
    },
    () => {
      item.decoding = false
      if (!item.audio) item.ok = false
    },
  )
}

const decodeAll = () => Object.values(pools).forEach((list) => list?.forEach(decode))

function useAudioElement(item: FileItem, url: string) {
  const audio = new Audio()
  audio.preload = 'auto'
  audio.addEventListener('error', () => (item.ok = false))
  audio.src = url
  item.audio = audio
}

/** Download the sound files once; each plays through the same engine as the built-in sounds. */
function loadFiles() {
  if (filesStarted) return
  filesStarted = true
  for (const [name, files] of Object.entries(SOUND_FILES) as [SoundName, string[]][]) {
    pools[name] = files.map((file) => {
      const url = `${import.meta.env.BASE_URL}sounds/${file}`
      const item: FileItem = { ok: true, data: null, buffer: null, decoding: false, audio: null }
      fetch(url)
        .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(String(r.status)))))
        .then((data) => {
          item.data = data
          decode(item)
        })
        .catch(() => useAudioElement(item, url))
      return item
    })
  }
}

/** Call on the first click: browsers start sound only after the user interacts with the page. */
export function unlockSound() {
  loadFiles()
  const c = getCtx()
  if (c && c.state === 'suspended') void c.resume()
  decodeAll()
}

export const isSoundUnlocked = () => !!ctx && ctx.state === 'running'

/* Shuffle bag: random order, but every sound plays once before any repeats. */
const bags: Record<string, { size: number; left: number[] }> = {}
const lastPick: Record<string, number> = {}
function pickRandom(key: string, count: number): number {
  if (count <= 1) return 0
  let bag = bags[key]
  if (!bag || bag.size !== count || !bag.left.length) {
    bag = { size: count, left: Array.from({ length: count }, (_, i) => i) }
    bags[key] = bag
  }
  let pos = Math.floor(Math.random() * bag.left.length)
  if (bag.left[pos] === lastPick[key] && bag.left.length > 1) pos = (pos + 1) % bag.left.length
  const i = bag.left.splice(pos, 1)[0]
  lastPick[key] = i
  return i
}

/** False when the file can't play right now (a built-in sound plays instead). */
function playFile(item: FileItem, fallback: () => void): boolean {
  if (item.buffer && ctx) {
    try {
      if (ctx.state === 'suspended') void ctx.resume()
      const src = ctx.createBufferSource()
      src.buffer = item.buffer
      src.connect(ctx.destination)
      src.start()
      return true
    } catch {
      return false
    }
  }
  if (!item.audio) return false // still downloading or decoding
  try {
    item.audio.currentTime = 0
    item.audio.play().catch(fallback)
    return true
  } catch {
    return false
  }
}

interface ToneOptions {
  freq: number
  start?: number
  dur?: number
  type?: OscillatorType
  vol?: number
  slideTo?: number
}

function tone(c: AudioContext, { freq, start = 0, dur = 0.2, type = 'sine', vol = 0.25, slideTo = 0 }: ToneOptions) {
  const t0 = c.currentTime + start
  const osc = c.createOscillator()
  const gain = c.createGain()
  osc.type = type
  osc.frequency.setValueAtTime(freq, t0)
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur)
  gain.gain.setValueAtTime(0.0001, t0)
  gain.gain.exponentialRampToValueAtTime(vol, t0 + 0.012)
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur)
  osc.connect(gain)
  gain.connect(c.destination)
  osc.start(t0)
  osc.stop(t0 + dur + 0.05)
}

const notes = (c: AudioContext, freqs: number[], step: number, opts: Omit<ToneOptions, 'freq'>) =>
  freqs.forEach((freq, i) => tone(c, { ...opts, freq, start: (opts.start ?? 0) + i * step }))

/* Several variants per sound; one is picked at random. */
const SYNTH: Record<SoundName, Synth[]> = {
  tick: [(c) => tone(c, { freq: 1200, dur: 0.06, type: 'square', vol: 0.08 })],
  beep: [(c) => tone(c, { freq: 740, dur: 0.2, type: 'triangle', vol: 0.35 })],
  reveal: [], // the 3-2-1 beeps come from the clock
  open: [(c) => tone(c, { freq: 300, slideTo: 900, dur: 0.25, type: 'triangle', vol: 0.2 })],
  start: [(c) => notes(c, [392, 523, 659, 784], 0.11, { dur: 0.22, type: 'triangle', vol: 0.25 })],
  help: [(c) => notes(c, [880, 1320], 0.1, { dur: 0.3, type: 'sine', vol: 0.25 })],
  correct: [
    (c) => {
      notes(c, [523, 659, 784], 0.1, { dur: 0.18, type: 'triangle', vol: 0.3 })
      tone(c, { freq: 1047, start: 0.3, dur: 0.7, type: 'triangle', vol: 0.3 })
    },
    (c) => notes(c, [784, 988, 1175, 1568], 0.08, { dur: 0.3, type: 'sine', vol: 0.28 }),
    (c) => {
      notes(c, [659, 659, 659], 0.12, { dur: 0.1, type: 'square', vol: 0.12 })
      tone(c, { freq: 880, start: 0.4, dur: 0.6, type: 'triangle', vol: 0.3 })
    },
  ],
  wrong: [
    (c) => {
      tone(c, { freq: 220, slideTo: 130, dur: 0.35, type: 'sawtooth', vol: 0.18 })
      tone(c, { freq: 170, slideTo: 90, start: 0.38, dur: 0.55, type: 'sawtooth', vol: 0.18 })
    },
    (c) => notes(c, [392, 370, 349, 311], 0.28, { dur: 0.32, type: 'triangle', vol: 0.25 }),
    (c) => tone(c, { freq: 140, dur: 0.8, type: 'square', vol: 0.14 }),
  ],
  timeout: [
    (c) => {
      notes(c, [880, 880, 880], 0.2, { dur: 0.12, type: 'square', vol: 0.12 })
      tone(c, { freq: 170, slideTo: 90, start: 0.65, dur: 0.6, type: 'sawtooth', vol: 0.18 })
    },
  ],
  tie: [(c) => notes(c, [330, 392, 330, 392], 0.16, { dur: 0.22, type: 'triangle', vol: 0.25 })],
  winner: [
    (c) => {
      notes(c, [392, 523, 659, 784], 0.14, { dur: 0.22, type: 'triangle', vol: 0.3 })
      ;[523, 659, 784, 1047].forEach((freq) => tone(c, { freq, start: 0.62, dur: 1.4, type: 'triangle', vol: 0.14 }))
    },
  ],
}

function playSynth(variant: Synth) {
  const c = getCtx()
  if (!c) return
  if (c.state === 'suspended') void c.resume()
  try {
    variant(c)
  } catch {
    /* sound is optional */
  }
}

let christmas = false

/** The Christmas theme plays its own sounds (bells, sleigh bells, and carols) instead of the normal ones. */
export function setChristmasSounds(on: boolean) {
  christmas = on
}

/** Play a sound: one random pick from its built-in variants and its working files. */
export function playSound(name: SoundName) {
  if (christmas) {
    const c = getCtx()
    if (c) {
      if (c.state === 'suspended') void c.resume()
      playChristmas(c, name)
    }
    return
  }
  loadFiles()
  decodeAll()
  const synths = SYNTH[name] ?? []
  const files = (pools[name] ?? []).filter((item) => item.ok)
  const count = synths.length + files.length
  if (!count) return
  const i = pickRandom(name, count)
  if (i < synths.length) return playSynth(synths[i])
  const backup = () => synths.length && playSynth(synths[Math.floor(Math.random() * synths.length)])
  if (!playFile(files[i - synths.length], backup)) backup()
}
