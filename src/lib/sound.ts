import { rarityRank, type Rarity } from '../data/cards'
import { readItem, writeItem } from './storage'

// Every sound is synthesised, so there are no audio files to load or license.
const KEY = 'fourth-and-foil:muted'
let muted = readItem(KEY) === '1'
let ctx: AudioContext | null = null
let noise: AudioBuffer | null = null

export const isMuted = () => muted
export function setMuted(value: boolean) {
  muted = value
  writeItem(KEY, value ? '1' : '0')
}

function audio(): AudioContext | null {
  if (muted || typeof AudioContext === 'undefined') return null
  ctx ??= new AudioContext()
  if (ctx.state === 'suspended') void ctx.resume()
  return ctx
}

function noiseBuffer(ac: AudioContext): AudioBuffer {
  if (!noise) {
    noise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate)
    const data = noise.getChannelData(0)
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
  }
  return noise
}

function hiss(duration: number, from: number, to: number, volume: number) {
  const ac = audio()
  if (!ac) return
  const t = ac.currentTime
  const src = new AudioBufferSourceNode(ac, { buffer: noiseBuffer(ac), loop: true })
  const filter = new BiquadFilterNode(ac, { type: 'bandpass', Q: 0.8, frequency: from })
  const gain = new GainNode(ac, { gain: volume })
  filter.frequency.exponentialRampToValueAtTime(to, t + duration)
  gain.gain.exponentialRampToValueAtTime(0.0001, t + duration)
  src.connect(filter).connect(gain).connect(ac.destination)
  src.start(t, Math.random() * 0.5)
  src.stop(t + duration)
}

function tone(freq: number, delay: number, duration: number, volume: number, type: OscillatorType = 'triangle', slideTo = freq) {
  const ac = audio()
  if (!ac) return
  const t = ac.currentTime + delay
  const osc = new OscillatorNode(ac, { type, frequency: freq })
  const gain = new GainNode(ac, { gain: 0.0001 })
  osc.frequency.setValueAtTime(freq, t)
  osc.frequency.exponentialRampToValueAtTime(slideTo, t + duration)
  gain.gain.setValueAtTime(0.0001, t)
  gain.gain.exponentialRampToValueAtTime(volume, t + 0.012)
  gain.gain.exponentialRampToValueAtTime(0.0001, t + duration)
  osc.connect(gain).connect(ac.destination)
  osc.start(t)
  osc.stop(t + duration)
}

const CHORD = [392, 493.9, 587.3, 784, 987.8, 1174.7, 1568]

export const sound = {
  /** One short scratch; called repeatedly while the foil tears. */
  rip: (progress: number) => hiss(0.07, 2200 + progress * 2500, 5000, 0.1 + progress * 0.12),
  burst: () => {
    hiss(0.7, 5000, 180, 0.4)
    tone(120, 0, 0.5, 0.45, 'sine', 38)
  },
  coins: () => {
    tone(988, 0, 0.12, 0.12)
    tone(1319, 0.08, 0.4, 0.14)
  },
  flip: () => hiss(0.13, 900, 3800, 0.16),
  slam: () => {
    tone(95, 0, 0.6, 0.6, 'sine', 32)
    hiss(0.25, 700, 120, 0.3)
  },
  /** A soft hum that swells and rises for the given seconds. Returns a function that fades it out early. */
  charge: (seconds: number): (() => void) => {
    const ac = audio()
    if (!ac) return () => {}
    const t = ac.currentTime
    const end = t + seconds
    const filter = new BiquadFilterNode(ac, { type: 'lowpass', frequency: 220, Q: 0.5 })
    const gain = new GainNode(ac, { gain: 0.0001 })
    filter.frequency.setValueAtTime(220, t)
    filter.frequency.exponentialRampToValueAtTime(900, end)
    gain.gain.setValueAtTime(0.0001, t)
    gain.gain.linearRampToValueAtTime(0.05, t + 0.3)
    gain.gain.linearRampToValueAtTime(0.2, end - 0.08)
    gain.gain.linearRampToValueAtTime(0.0001, end)
    filter.connect(gain).connect(ac.destination)
    // A root and a fifth, very slightly detuned so the hum feels alive.
    const voices = [[98, 0], [98, 7], [147, -4]].map(([frequency, detune]) => {
      const osc = new OscillatorNode(ac, { type: 'triangle', frequency, detune })
      osc.frequency.setValueAtTime(frequency, t)
      osc.frequency.exponentialRampToValueAtTime(frequency * 2, end)
      osc.connect(filter)
      osc.start(t)
      osc.stop(end)
      return osc
    })
    return () => {
      const now = ac.currentTime
      if (now >= end) return
      gain.gain.cancelAndHoldAtTime?.(now)
      gain.gain.setTargetAtTime(0.0001, now, 0.03)
      voices.forEach((osc) => osc.stop(now + 0.2))
    }
  },
  /** Soft, deep boom as the charge lets go. */
  release: () => {
    tone(150, 0, 0.7, 0.45, 'sine', 42)
    hiss(0.5, 900, 160, 0.12)
  },
  /** Gusting wind for the given seconds. Returns a function that fades it out early. */
  wind: (seconds: number, volume: number): (() => void) => {
    const ac = audio()
    if (!ac) return () => {}
    const t = ac.currentTime
    const end = t + seconds
    const src = new AudioBufferSourceNode(ac, { buffer: noiseBuffer(ac), loop: true })
    const filter = new BiquadFilterNode(ac, { type: 'bandpass', Q: 1.4, frequency: 260 })
    const gain = new GainNode(ac, { gain: 0.0001 })
    filter.frequency.setValueAtTime(260, t)
    for (let s = 0.5, high = true; s < seconds; s += 0.5, high = !high)
      filter.frequency.linearRampToValueAtTime(high ? 480 + Math.random() * 240 : 260 + Math.random() * 80, t + s)
    gain.gain.setValueAtTime(0.0001, t)
    gain.gain.linearRampToValueAtTime(volume, t + seconds * 0.35)
    gain.gain.setValueAtTime(volume, end - seconds * 0.25)
    gain.gain.linearRampToValueAtTime(0.0001, end)
    src.connect(filter).connect(gain).connect(ac.destination)
    src.start(t)
    src.stop(end)
    return () => {
      const now = ac.currentTime
      if (now >= end) return
      gain.gain.cancelAndHoldAtTime?.(now)
      gain.gain.setTargetAtTime(0.0001, now, 0.05)
      src.stop(now + 0.3)
    }
  },
  /** Ice splitting; strength is 0 to 1. */
  iceCrack: (strength: number) => {
    hiss(0.08, 3800, 1300, 0.2 + strength * 0.12)
    tone(1500, 0, 0.05, 0.05, 'triangle', 600)
    tone(170, 0, 0.16, 0.25 + strength * 0.15, 'sine', 65)
  },
  shatter: () => {
    hiss(0.35, 5500, 2200, 0.14)
    tone(130, 0, 0.45, 0.35, 'sine', 45)
    ;[1568, 2093, 1760, 2637, 2349, 3136].forEach((f, i) => tone(f, 0.03 + i * 0.045, 0.5, 0.035, 'sine'))
  },
  /** A soft icy chord for the storm clearing. */
  chill: () => [523, 784, 1047, 1319].forEach((f, i) => tone(f, i * 0.09, 1.3, 0.06, 'sine')),
  heartbeat: () => {
    tone(62, 0, 0.2, 0.7, 'sine', 38)
    tone(54, 0.2, 0.24, 0.5, 'sine', 34)
  },
  floodlight: () => {
    hiss(0.12, 1800, 300, 0.4)
    tone(140, 0, 0.3, 0.35, 'square', 55)
  },
  roar: () => {
    hiss(2.6, 700, 1100, 0.5)
    hiss(1.8, 1600, 900, 0.25)
    tone(90, 0, 0.8, 0.5, 'sine', 35)
  },
  /** Two rising and falling wails, for the Boss warning. */
  siren: () => {
    for (let i = 0; i < 2; i++) {
      tone(330, i * 0.6, 0.3, 0.16, 'sawtooth', 660)
      tone(660, i * 0.6 + 0.3, 0.3, 0.16, 'sawtooth', 330)
    }
  },
  /** A doorbell's ding-dong: someone's at the door with a delivery. */
  doorbell: () => {
    const chime = (freq: number, delay: number) => {
      tone(freq, delay, 1.3, 0.16, 'sine')
      tone(freq * 2, delay, 0.6, 0.04, 'sine')
      tone(freq * 3, delay, 0.25, 0.015, 'sine')
    }
    chime(659, 0) // ding
    chime(523, 0.45) // dong
  },
  /**
   * A warm peal of Christmas bells (an original tune) for the present opening: they climb a major
   * chord, then ring together. Each bell is a few sine overtones at bell-like ratios, fading slowly.
   */
  bells: () => {
    const bell = (freq: number, delay: number, volume: number) => {
      tone(freq, delay, 2.4, volume, 'sine')
      tone(freq * 2, delay, 1.6, volume * 0.5, 'sine')
      tone(freq * 2.76, delay, 1.1, volume * 0.28, 'sine')
      tone(freq * 5.4, delay, 0.5, volume * 0.12, 'sine')
    }
    ;[523, 659, 784, 1047].forEach((f, i) => bell(f, i * 0.2, 0.09))
    ;[523, 659, 784].forEach((f) => bell(f, 0.95, 0.06))
  },
  /** Something heavy landing on snow. */
  thud: () => {
    tone(75, 0, 0.4, 0.6, 'sine', 38)
    hiss(0.25, 500, 200, 0.3)
  },
  /** A lid popping off. */
  pop: () => {
    tone(420, 0, 0.12, 0.25, 'sine', 900)
    hiss(0.3, 1500, 5000, 0.3)
  },
  reveal: (rarity: Rarity) => {
    const notes = [1, 2, 3, 5, 7, 7][rarityRank(rarity)]
    for (let i = 0; i < notes; i++) tone(CHORD[i], i * 0.075, 0.45 + notes * 0.1, 0.13)
    if (rarity === 'boss') tone(98, 0, 1.2, 0.4, 'sawtooth', 49) // a low growl under the chord
  },
}
