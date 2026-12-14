/*
 * Christmas sounds for the Christmas theme, all synthesized (no files): bells, sleigh bells, and a glockenspiel.
 * The melodies are traditional and in the public domain: Jingle Bells (1857), We Wish You a Merry Christmas, Deck the Halls.
 */
import type { SoundName } from './sound'

type Variant = (c: AudioContext, out: AudioNode, noise: AudioBuffer, at: number) => void

/** Note names to Hz: 'C5', 'F#4', 'Bb3'. */
const SEMI: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }
function hz(n: string) {
  const m = /^([A-G])([#b]?)(\d)$/.exec(n)!
  const semi = SEMI[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0) + (Number(m[3]) + 1) * 12
  return 440 * Math.pow(2, (semi - 69) / 12)
}

interface OscOptions {
  freq: number
  at: number
  dur: number
  type?: OscillatorType
  vol?: number
  attack?: number
  slideTo?: number
}

function osc(c: AudioContext, out: AudioNode, { freq, at, dur, type = 'sine', vol = 0.2, attack = 0.005, slideTo = 0 }: OscOptions) {
  const o = c.createOscillator()
  const g = c.createGain()
  o.type = type
  o.frequency.setValueAtTime(freq, at)
  if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, at + dur)
  g.gain.setValueAtTime(0.0001, at)
  g.gain.exponentialRampToValueAtTime(vol, at + attack)
  g.gain.exponentialRampToValueAtTime(0.0001, at + dur)
  o.connect(g)
  g.connect(out)
  o.start(at)
  o.stop(at + dur + 0.05)
}

/** Church bell: inharmonic partials, the higher ones fade faster. */
function bell(c: AudioContext, out: AudioNode, freq: number, at: number, dur = 1.6, vol = 0.18) {
  ;[
    [1, 1],
    [2, 0.55],
    [2.76, 0.4],
    [5.4, 0.22],
    [8.93, 0.12],
  ].forEach(([r, a], k) => osc(c, out, { freq: freq * r, at, dur: dur / (1 + k * 0.7), vol: vol * a }))
}

/** Glockenspiel / music box: for melodies. */
function glock(c: AudioContext, out: AudioNode, freq: number, at: number, dur = 0.7, vol = 0.2) {
  osc(c, out, { freq, at, dur, vol })
  osc(c, out, { freq: freq * 4, at, dur: dur * 0.35, vol: vol * 0.22 })
  osc(c, out, { freq: freq * 2, at, dur: dur * 0.6, vol: vol * 0.3, type: 'triangle' })
}

/** Sleigh bells: a short burst of bright noise with two metallic pings. */
function jingle(c: AudioContext, out: AudioNode, noise: AudioBuffer, at: number, vol = 0.12) {
  const src = c.createBufferSource()
  src.buffer = noise
  const bp = c.createBiquadFilter()
  bp.type = 'bandpass'
  bp.frequency.value = 7500
  bp.Q.value = 1.2
  const g = c.createGain()
  g.gain.setValueAtTime(0.0001, at)
  g.gain.exponentialRampToValueAtTime(vol, at + 0.004)
  g.gain.exponentialRampToValueAtTime(0.0001, at + 0.09)
  src.connect(bp)
  bp.connect(g)
  g.connect(out)
  src.start(at, Math.random() * 0.8, 0.12)
  osc(c, out, { freq: 5200 + Math.random() * 400, at, dur: 0.07, vol: vol * 0.25 })
  osc(c, out, { freq: 6900 + Math.random() * 500, at: at + 0.012, dur: 0.06, vol: vol * 0.2 })
}

/** A shake: several quick jingles. */
function shake(c: AudioContext, out: AudioNode, noise: AudioBuffer, at: number, hits = 4, gap = 0.035, vol = 0.12) {
  for (let i = 0; i < hits; i++) jingle(c, out, noise, at + i * gap + Math.random() * 0.008, vol * (i === 0 ? 1 : 0.7))
}

type Notes = [string | null, number][]

/** Play a melody; returns its length in seconds. */
function melody(c: AudioContext, out: AudioNode, at: number, beat: number, list: Notes, vol = 0.2) {
  let t = at
  for (const [n, beats] of list) {
    if (n) glock(c, out, hz(n), t, Math.max(0.35, beats * beat * 1.6), vol)
    t += beats * beat
  }
  return t - at
}

/** Sleigh bells on every beat while a melody plays. */
function sleighBeat(c: AudioContext, out: AudioNode, noise: AudioBuffer, at: number, beat: number, beats: number, vol = 0.09) {
  for (let i = 0; i < beats; i++) shake(c, out, noise, at + i * beat, i % 2 ? 2 : 3, 0.03, vol)
}

const JINGLE: Notes = [['E5', 1], ['E5', 1], ['E5', 2], ['E5', 1], ['E5', 1], ['E5', 2], ['E5', 1], ['G5', 1], ['C5', 1.5], ['D5', 0.5], ['E5', 4]]
const WISH: Notes = [
  ['G4', 1], ['C5', 1], ['C5', 0.5], ['D5', 0.5], ['C5', 0.5], ['B4', 0.5], ['A4', 1], ['A4', 1],
  ['A4', 1], ['D5', 1], ['D5', 0.5], ['E5', 0.5], ['D5', 0.5], ['C5', 0.5], ['B4', 1], ['G4', 1],
  ['G4', 1], ['E5', 1], ['E5', 0.5], ['F5', 0.5], ['E5', 0.5], ['D5', 0.5], ['C5', 1], ['A4', 1],
  ['G4', 0.5], ['G4', 0.5], ['A4', 1], ['D5', 1], ['B4', 1], ['C5', 3],
]
const DECK: Notes = [['G5', 0.75], ['F5', 0.25], ['E5', 0.5], ['D5', 0.5], ['C5', 0.5], ['D5', 0.5], ['E5', 0.5], ['C5', 0.5]]

/** Several variants per sound; one is picked at random. */
export const CHRISTMAS_SOUNDS: Record<SoundName, Variant[]> = {
  tick: [(c, out, _n, t) => glock(c, out, hz('C7'), t, 0.18, 0.06)],
  beep: [(c, out, _n, t) => bell(c, out, hz('G5'), t, 0.9, 0.2)],
  reveal: [],
  open: [
    (c, out, n, t) => {
      shake(c, out, n, t, 5, 0.03, 0.1)
      melody(c, out, t + 0.05, 0.07, [['C6', 1], ['E6', 1], ['G6', 1], ['C7', 1]], 0.12)
    },
  ],
  start: [
    (c, out, n, t) => {
      melody(c, out, t, 0.2, JINGLE, 0.2)
      sleighBeat(c, out, n, t, 0.2, 16)
    },
  ],
  help: [
    (c, out, n, t) => {
      melody(c, out, t, 0.12, [['E6', 1], ['B6', 1], ['E7', 1]], 0.13)
      shake(c, out, n, t + 0.3, 3, 0.04, 0.06)
    },
  ],
  correct: [
    (c, out, n, t) => {
      // "Jingle bells, jingle bells"
      melody(c, out, t, 0.17, [...JINGLE.slice(0, 6), ['G5', 1], ['C6', 3]], 0.22)
      sleighBeat(c, out, n, t, 0.17, 10, 0.1)
    },
    (c, out, n, t) => {
      // bells ringing up and a sleigh shake
      shake(c, out, n, t, 6, 0.035, 0.12)
      ;['C5', 'E5', 'G5', 'C6'].forEach((note, i) => bell(c, out, hz(note), t + i * 0.12, 1.8, 0.14))
    },
    (c, out, n, t) => {
      // "Deck the halls with boughs of holly"
      melody(c, out, t, 0.2, [...DECK, ['C6', 2]], 0.22)
      shake(c, out, n, t + 6 * 0.2 * 0.5 + 0.2, 4, 0.035, 0.1)
    },
  ],
  wrong: [
    (c, out, _n, t) => ['E4', 'Eb4', 'D4', 'Db4'].forEach((note, i) => bell(c, out, hz(note), t + i * 0.28, 1, 0.14)),
    (c, out, n, t) => {
      osc(c, out, { freq: 196, slideTo: 150, at: t, dur: 0.38, type: 'triangle', vol: 0.3 })
      osc(c, out, { freq: 165, slideTo: 98, at: t + 0.42, dur: 0.7, type: 'triangle', vol: 0.3 })
      shake(c, out, n, t + 0.42, 2, 0.06, 0.04)
    },
    (c, out, _n, t) => {
      bell(c, out, hz('G3'), t, 1.4, 0.24)
      bell(c, out, hz('D3'), t + 0.45, 1.8, 0.24)
    },
  ],
  timeout: [
    (c, out, _n, t) => {
      ;[0, 0.35, 0.7].forEach((d) => bell(c, out, hz('A5'), t + d, 0.5, 0.15))
      bell(c, out, hz('D3'), t + 1.1, 1.8, 0.26)
    },
  ],
  tie: [
    (c, out, n, t) =>
      ['E5', 'G5', 'E5', 'G5'].forEach((note, i) => {
        bell(c, out, hz(note), t + i * 0.22, 0.8, 0.14)
        jingle(c, out, n, t + i * 0.22, 0.06)
      }),
  ],
  winner: [
    (c, out, n, t) => {
      const beat = 0.21
      const len = melody(c, out, t, beat, WISH, 0.22)
      sleighBeat(c, out, n, t, beat, Math.round(len / beat), 0.08)
      ;['C5', 'E5', 'G5', 'C6'].forEach((note) => bell(c, out, hz(note), t + len - 3 * beat, 2.6, 0.1))
      shake(c, out, n, t + len - 3 * beat, 8, 0.03, 0.12)
    },
  ],
}

let out: DynamicsCompressorNode | null = null
let noise: AudioBuffer | null = null
const last: Partial<Record<SoundName, number>> = {}

/** Play the Christmas version of a sound (never the same variant twice in a row). */
export function playChristmas(c: AudioContext, name: SoundName) {
  const list = CHRISTMAS_SOUNDS[name]
  if (!list.length) return
  if (!out || out.context !== c) {
    // A light compressor keeps chords and bells from clipping on loud speakers.
    out = c.createDynamicsCompressor()
    out.threshold.value = -14
    out.ratio.value = 4
    out.connect(c.destination)
    noise = c.createBuffer(1, c.sampleRate, c.sampleRate)
    const d = noise.getChannelData(0)
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
  }
  let i = Math.floor(Math.random() * list.length)
  if (list.length > 1 && i === last[name]) i = (i + 1) % list.length
  last[name] = i
  try {
    list[i](c, out, noise!, c.currentTime + 0.02)
  } catch {
    /* sound is optional */
  }
}
