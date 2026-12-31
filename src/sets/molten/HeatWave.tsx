import { useEffect, useRef, type CSSProperties } from 'react'
import { sound } from '../../lib/sound'
import { useBigPull, type BigPullProps } from '../useBigPull'

// Keep in step with the heat-rise and heat-wobble timings in index.css.
const FLIP_AT = 2600
const END_AT = 3200
const BURSTS = [0.3, 0.55, 0.78] // when a new set of cracks splits open, as a share of FLIP_AT

const CUES = [
  ...BURSTS.map((b, i) => [b * FLIP_AT, () => sound.crackle(i / 2)] as const),
  [FLIP_AT, sound.whoomp] as const,
]

type Point = [number, number]
/** A glowing crack that draws itself between two moments. Points are relative to the card's top left. */
interface Crack { points: Point[]; from: number; to: number; width: number }
interface Ember { x: number; y: number; born: number; life: number; drift: number; size: number }
interface Spark { vx: number; vy: number; size: number; hue: number }

const rand = (min: number, max: number) => min + Math.random() * (max - min)

/** Each burst sends cracks up from the bottom edge, splitting as they climb. */
function makeCracks(w: number, h: number): Crack[] {
  const cracks: Crack[] = []
  BURSTS.forEach((from, n) => {
    for (let i = 0; i < 3 + n; i++) {
      const points: Point[] = [[w * rand(0.08, 0.92), h]]
      const reach = h * rand(0.35, 0.55) * (0.8 + n * 0.25)
      const steps = 8
      for (let s = 1; s <= steps; s++) {
        const [px, py] = points[s - 1]
        points.push([Math.min(w, Math.max(0, px + rand(-0.09, 0.09) * w)), Math.max(0, py - reach / steps)])
        // Now and then a side branch splits off.
        if (s > 2 && s < steps - 1 && Math.random() < 0.35) {
          const [bx, by] = points[s]
          const side = Math.random() < 0.5 ? -1 : 1
          const start = from + (0.12 * s) / steps
          cracks.push({ points: [[bx, by], [bx + side * w * rand(0.08, 0.18), by - h * rand(0.04, 0.1)], [bx + side * w * rand(0.14, 0.26), by - h * rand(0.08, 0.16)]], from: start, to: start + 0.08, width: 0.8 })
        }
      }
      cracks.push({ points, from, to: from + 0.14, width: 1.5 + n * 0.35 })
    }
  })
  return cracks
}

function makeSparks(): Spark[] {
  return Array.from({ length: 70 }, () => {
    const angle = Math.random() * Math.PI * 2
    const speed = rand(350, 1100)
    return { vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed - 250, size: rand(1.2, 3.2), hue: rand(18, 50) }
  })
}

/** Traces the part of a crack that has grown so far. */
function trace(g: CanvasRenderingContext2D, { points, from, to }: Crack, p: number) {
  const reach = Math.min(1, (p - from) / (to - from)) * (points.length - 1)
  g.moveTo(...points[0])
  for (let i = 1; i < points.length && i - 1 < reach; i++) {
    const part = Math.min(1, reach - (i - 1))
    const [ax, ay] = points[i - 1], [bx, by] = points[i]
    g.lineTo(ax + (bx - ax) * part, ay + (by - ay) * part)
  }
}

/** The card's heat as a colour: dark red, then orange, then white-hot. */
const heat = (p: number) => `hsl(${8 + 42 * p} 100% ${22 + 62 * p ** 2}%)`

/** Epic: the card heats up, glowing cracks climb it in three bursts, then it flips in a blast of heat. */
export function HeatWave({ target, onFlip, onDone }: BigPullProps) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const skip = useBigPull({ flipAt: FLIP_AT, endAt: END_AT, onFlip, onDone, cues: CUES })

  useEffect(() => sound.fireRoar(FLIP_AT / 1000), [])

  useEffect(() => {
    const el = canvas.current
    const g = el?.getContext('2d')
    if (!el || !g) return
    const ratio = Math.min(2, devicePixelRatio)
    el.width = innerWidth * ratio
    el.height = innerHeight * ratio

    const { width: w, height: h } = target.getBoundingClientRect()
    const thick = Math.max(0.5, w / 200) // line weights scale with the card
    const cracks = makeCracks(w, h)
    const sparks = makeSparks()
    const embers: Ember[] = []
    let frame = 0
    let lastEmber = 0
    const start = performance.now()

    const draw = (now: number) => {
      const t = Math.max(0, now - start)
      const p = Math.min(1, t / FLIP_AT)
      const box = target.getBoundingClientRect()
      g.setTransform(ratio, 0, 0, ratio, 0, 0)
      g.globalAlpha = 1
      g.shadowBlur = 0
      g.clearRect(0, 0, innerWidth, innerHeight)
      g.translate(box.left, box.top)
      g.lineCap = 'round'
      g.lineJoin = 'round'

      // Embers drift up off the card the whole time, more of them as it heats up.
      const gap = 160 - 130 * p
      while (t < FLIP_AT && t - lastEmber > gap) {
        lastEmber += gap
        embers.push({ x: rand(0.05, 0.95) * w, y: rand(0.3, 1) * h, born: t, life: rand(900, 1600), drift: rand(-1, 1), size: rand(1, 2.6) })
      }
      for (const e of embers) {
        const age = (t - e.born) / e.life
        if (age >= 1) continue
        g.globalAlpha = Math.sin(Math.PI * age) * 0.95
        g.fillStyle = age < 0.5 ? '#ffd27a' : '#ff6a1a'
        g.shadowColor = '#ff5a00'
        g.shadowBlur = 8
        g.beginPath()
        g.arc(e.x + Math.sin(age * 9 + e.drift * 4) * 6 + e.drift * age * 30, e.y - age * h * 0.9, e.size * thick, 0, Math.PI * 2)
        g.fill()
      }
      g.shadowBlur = 0

      if (t < FLIP_AT) {
        // Heat shimmer rising off the top of the card.
        g.strokeStyle = '#ffb36b'
        g.lineWidth = thick
        for (let i = 0; i < 7; i++) {
          const x0 = w * (0.12 + i * 0.127)
          g.globalAlpha = 0.1 + 0.18 * p
          g.beginPath()
          for (let y = 0; y <= h * 0.55; y += 4) {
            const x = x0 + Math.sin(y / 14 - t / 120 + i) * (3 + 6 * p) * thick
            if (y === 0) g.moveTo(x, -y)
            else g.lineTo(x, -y)
          }
          g.stroke()
        }

        // The card itself glows hotter and hotter.
        g.globalAlpha = 0.25 + 0.6 * p ** 1.6
        g.fillStyle = heat(p)
        g.beginPath()
        g.roundRect(-2 * thick, -2 * thick, w + 4 * thick, h + 4 * thick, w * 0.05)
        g.fill()

        // Cracks: a wide orange glow under a thin yellow-white core.
        const pulse = 0.85 + 0.15 * Math.sin(t / 70)
        for (const [color, scale, blur] of [['#ff5a14', 2.6, 14], ['#fff1b0', 1, 4]] as const) {
          g.strokeStyle = color
          g.shadowColor = '#ff6a00'
          g.shadowBlur = blur * thick
          g.globalAlpha = pulse
          for (const c of cracks) {
            if (p <= c.from) continue
            g.lineWidth = c.width * scale * thick
            g.beginPath()
            trace(g, c, p)
            g.stroke()
          }
        }
        g.shadowBlur = 0
      } else {
        // The blast: a white-hot flash, a ring of heat rushing out, and sparks.
        const age = (t - FLIP_AT) / 1000
        const fade = Math.max(0, 1 - (t - FLIP_AT) / (END_AT - FLIP_AT))
        const cx = w / 2, cy = h / 2

        const flash = g.createRadialGradient(cx, cy, 0, cx, cy, h * (0.7 + age * 3))
        flash.addColorStop(0, 'rgb(255 244 210 / 0.9)')
        flash.addColorStop(0.4, 'rgb(255 140 40 / 0.5)')
        flash.addColorStop(1, 'rgb(255 70 0 / 0)')
        g.globalAlpha = fade ** 1.4
        g.fillStyle = flash
        g.fillRect(-innerWidth, -innerHeight, innerWidth * 3, innerHeight * 3)

        g.globalAlpha = fade
        g.strokeStyle = '#ffb347'
        g.shadowColor = '#ff5a00'
        g.shadowBlur = 20
        g.lineWidth = Math.max(1, 14 * fade) * thick
        g.beginPath()
        g.ellipse(cx, cy, w * (0.6 + age * 4.5), h * (0.5 + age * 3.4), 0, 0, Math.PI * 2)
        g.stroke()

        g.shadowBlur = 6
        for (const s of sparks) {
          const x = cx + s.vx * age, y = cy + s.vy * age + 900 * age * age
          g.strokeStyle = `hsl(${s.hue} 100% 65%)`
          g.lineWidth = s.size * thick
          g.beginPath()
          g.moveTo(x, y)
          g.lineTo(x - s.vx * 0.03, y - (s.vy + 1800 * age) * 0.03)
          g.stroke()
        }
        g.shadowBlur = 0
      }
      frame = requestAnimationFrame(draw)
    }
    frame = requestAnimationFrame(draw)
    return () => cancelAnimationFrame(frame)
  }, [target])

  const box = target.getBoundingClientRect()
  return (
    <div
      className="heat-wave"
      onClick={skip}
      style={{ '--x': `${box.left + box.width / 2}px`, '--y': `${box.top + box.height / 2}px`, '--r': `${box.height * 0.6}px` } as CSSProperties}
    >
      <canvas ref={canvas} aria-hidden="true" />
    </div>
  )
}
