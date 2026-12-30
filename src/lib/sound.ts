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

function hiss(duration: number, from: number, to: number, volume: number) {
  const ac = audio()
  if (!ac) return
  if (!noise) {
    noise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate)
    const data = noise.getChannelData(0)
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
  }
  const t = ac.currentTime
  const src = new AudioBufferSourceNode(ac, { buffer: noise, loop: true })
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
  reveal: (rarity: Rarity) => {
    const notes = [1, 2, 3, 5, 7][rarityRank(rarity)]
    for (let i = 0; i < notes; i++) tone(CHORD[i], i * 0.075, 0.45 + notes * 0.1, 0.13)
  },
}
