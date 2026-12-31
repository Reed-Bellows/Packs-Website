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
  /** A fire that builds for the given seconds: a low roar with crackles. Returns a function that fades it out early. */
  fireRoar: (seconds: number): (() => void) => {
    const ac = audio()
    if (!ac) return () => {}
    const t = ac.currentTime
    const end = t + seconds
    const out = new GainNode(ac, { gain: 1 })
    out.connect(ac.destination)
    const src = new AudioBufferSourceNode(ac, { buffer: noiseBuffer(ac), loop: true })
    const filter = new BiquadFilterNode(ac, { type: 'lowpass', Q: 0.7, frequency: 260 })
    const gain = new GainNode(ac, { gain: 0.0001 })
    filter.frequency.setValueAtTime(260, t)
    filter.frequency.exponentialRampToValueAtTime(1500, end)
    gain.gain.setValueAtTime(0.0001, t)
    gain.gain.linearRampToValueAtTime(0.12, t + 0.4)
    gain.gain.linearRampToValueAtTime(0.32, end - 0.05)
    gain.gain.linearRampToValueAtTime(0.0001, end)
    src.connect(filter).connect(gain).connect(out)
    src.start(t)
    src.stop(end)
    // Crackles: tiny bright pops, more often as it heats up.
    for (let s = 0.15; s < seconds - 0.05; s += 0.03 + 0.14 * Math.random() * (1 - s / seconds)) {
      const pop = new AudioBufferSourceNode(ac, { buffer: noiseBuffer(ac) })
      const band = new BiquadFilterNode(ac, { type: 'bandpass', Q: 2, frequency: 1800 + Math.random() * 3500 })
      const env = new GainNode(ac, { gain: 0.0001 })
      const at = t + s
      env.gain.setValueAtTime(0.0001, at)
      env.gain.exponentialRampToValueAtTime(0.05 + 0.1 * Math.random(), at + 0.004)
      env.gain.exponentialRampToValueAtTime(0.0001, at + 0.03)
      pop.connect(band).connect(env).connect(out)
      pop.start(at, Math.random() * 0.9)
      pop.stop(at + 0.04)
    }
    return () => {
      const now = ac.currentTime
      if (now >= end) return
      out.gain.setTargetAtTime(0.0001, now, 0.04)
    }
  },
  /** Rock splitting open with a sizzle; strength is 0 to 1. */
  crackle: (strength: number) => {
    hiss(0.3, 6500, 2600, 0.1 + strength * 0.08)
    tone(140, 0, 0.22, 0.3 + strength * 0.15, 'sine', 50)
    for (let i = 0; i < 5; i++) tone(700 + Math.random() * 1600, i * 0.025, 0.03, 0.05, 'square', 300)
  },
  /** A deep rumble under the ground that grows for the given seconds. Returns a function that fades it out early. */
  rumble: (seconds: number): (() => void) => {
    const ac = audio()
    if (!ac) return () => {}
    const t = ac.currentTime
    const end = t + seconds
    const src = new AudioBufferSourceNode(ac, { buffer: noiseBuffer(ac), loop: true })
    const filter = new BiquadFilterNode(ac, { type: 'lowpass', Q: 1, frequency: 90 })
    const gain = new GainNode(ac, { gain: 0.0001 })
    filter.frequency.setValueAtTime(90, t)
    filter.frequency.linearRampToValueAtTime(220, end)
    gain.gain.setValueAtTime(0.0001, t)
    gain.gain.linearRampToValueAtTime(0.5, end - 0.05)
    gain.gain.linearRampToValueAtTime(0.0001, end)
    const sub = new OscillatorNode(ac, { type: 'sine', frequency: 38 })
    const subGain = new GainNode(ac, { gain: 0.0001 })
    subGain.gain.setValueAtTime(0.0001, t)
    subGain.gain.linearRampToValueAtTime(0.3, end - 0.05)
    subGain.gain.linearRampToValueAtTime(0.0001, end)
    src.connect(filter).connect(gain).connect(ac.destination)
    sub.connect(subGain).connect(ac.destination)
    src.start(t)
    src.stop(end)
    sub.start(t)
    sub.stop(end)
    return () => {
      const now = ac.currentTime
      if (now >= end) return
      for (const g of [gain, subGain]) {
        g.gain.cancelAndHoldAtTime?.(now)
        g.gain.setTargetAtTime(0.0001, now, 0.05)
      }
      src.stop(now + 0.3)
      sub.stop(now + 0.3)
    }
  },
  /** The volcano blowing: a huge boom, a long roar of rock and fire, and spattering lava. */
  eruption: () => {
    tone(70, 0, 1.4, 0.75, 'sine', 24)
    tone(140, 0, 0.5, 0.35, 'triangle', 45)
    hiss(1.6, 500, 110, 0.55)
    hiss(1.1, 3500, 900, 0.12)
    for (let i = 0; i < 14; i++) tone(300 + Math.random() * 900, 0.15 + Math.random() * 1.1, 0.05, 0.05, 'square', 120)
  },
  /** One deep push of the forge bellows. */
  bellows: () => {
    hiss(0.55, 180, 900, 0.32)
    tone(60, 0, 0.45, 0.3, 'sine', 40)
  },
  /** Molten metal pouring: a sizzle with bubbles for the given seconds. */
  pour: (seconds: number) => {
    hiss(seconds, 3200, 1800, 0.14)
    hiss(seconds, 420, 260, 0.2)
    for (let s = 0.1; s < seconds - 0.1; s += 0.06 + Math.random() * 0.12) tone(140 + Math.random() * 160, s, 0.09, 0.08, 'sine', 320 + Math.random() * 200)
  },
  /** A heavy sledgehammer swinging down through the air. */
  swing: () => hiss(0.28, 300, 1100, 0.2),
  /**
   * A cinematic impact for a hammer blow: a sub-bass boom that drops away, a distorted punch,
   * a sharp crack on contact and a rumbling tail, with a faint clink of metal on top.
   * Strength is 0 to 1; each strike lands harder.
   */
  clang: (strength: number) => {
    const ac = audio()
    if (!ac) return
    const t = ac.currentTime
    const hard = 1 + strength * 0.5
    // Everything goes through a soft clipper, for grit and weight.
    const drive = new WaveShaperNode(ac, {
      curve: Float32Array.from({ length: 1024 }, (_, i) => Math.tanh(((i / 1023) * 2 - 1) * 3.2)),
      oversample: '2x',
    })
    const master = new GainNode(ac, { gain: 0.55 * hard })
    drive.connect(master).connect(ac.destination)

    // The boom: a sine that falls from punchy to sub-bass.
    const boom = new OscillatorNode(ac, { type: 'sine', frequency: 160 })
    const boomGain = new GainNode(ac, { gain: 0.0001 })
    boom.frequency.setValueAtTime(160, t)
    boom.frequency.exponentialRampToValueAtTime(32, t + 0.7)
    boomGain.gain.setValueAtTime(0.0001, t)
    boomGain.gain.exponentialRampToValueAtTime(1, t + 0.006)
    boomGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.9 + strength * 0.3)
    boom.connect(boomGain).connect(drive)
    boom.start(t)
    boom.stop(t + 1.3)

    // The punch and the tail: one burst of noise, bright at first, then a low rumble.
    const burst = new AudioBufferSourceNode(ac, { buffer: noiseBuffer(ac) })
    const body = new BiquadFilterNode(ac, { type: 'lowpass', Q: 0.9, frequency: 2600 })
    const bodyGain = new GainNode(ac, { gain: 0.0001 })
    body.frequency.setValueAtTime(2600, t)
    body.frequency.exponentialRampToValueAtTime(140, t + 0.35)
    bodyGain.gain.setValueAtTime(0.0001, t)
    bodyGain.gain.exponentialRampToValueAtTime(0.9, t + 0.004)
    bodyGain.gain.exponentialRampToValueAtTime(0.25, t + 0.12)
    bodyGain.gain.exponentialRampToValueAtTime(0.0001, t + 1 + strength * 0.4)
    burst.connect(body).connect(bodyGain).connect(drive)
    burst.start(t, Math.random() * 0.5)
    burst.stop(t + 1.5)

    // The crack of contact: a very short, very bright snap, kept clean.
    hiss(0.035, 7000, 3500, 0.35 * hard)
    // A faint clink so it still reads as metal.
    tone(310, 0.004, 0.35, 0.05, 'sine')
    tone(760, 0.004, 0.2, 0.03, 'sine')
  },
  /** Hot metal plunged into water: a long rush of steam. */
  quench: () => {
    hiss(1.3, 7500, 2600, 0.32)
    hiss(0.9, 1400, 420, 0.14)
  },
  /** A deep fiery whoosh as the heat lets go. */
  whoomp: () => {
    hiss(0.9, 260, 1700, 0.5)
    hiss(0.5, 5000, 1600, 0.1)
    tone(85, 0, 0.8, 0.6, 'sine', 30)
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
  /** Steady rain for the given seconds. Returns a function that fades it out early. */
  rain: (seconds: number): (() => void) => {
    const ac = audio()
    if (!ac) return () => {}
    const t = ac.currentTime
    const end = t + seconds
    const src = new AudioBufferSourceNode(ac, { buffer: noiseBuffer(ac), loop: true })
    const filter = new BiquadFilterNode(ac, { type: 'highpass', Q: 0.4, frequency: 1800 })
    const gain = new GainNode(ac, { gain: 0.0001 })
    gain.gain.setValueAtTime(0.0001, t)
    gain.gain.linearRampToValueAtTime(0.07, t + 0.5)
    gain.gain.setValueAtTime(0.07, end - 0.4)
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
  /** A lightning crack and the thunder rolling after it. Strength is 0 to 1. */
  thunder: (strength: number) => {
    hiss(0.12, 6000, 1500, 0.25 + strength * 0.2)
    hiss(1.6 + strength * 1.2, 700, 70, 0.35 + strength * 0.3)
    tone(55, 0.05, 1.2 + strength, 0.3 + strength * 0.3, 'sine', 30)
  },
  /** Electricity crackling: a burst of short buzzing snaps. */
  zap: () => {
    for (let i = 0; i < 9; i++) tone(90 + Math.random() * 140, i * 0.05 + Math.random() * 0.03, 0.05, 0.12, 'sawtooth', 60)
    hiss(0.5, 5000, 2500, 0.08)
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
