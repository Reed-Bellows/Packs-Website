import { useEffect, useRef, type CSSProperties } from 'react'
import { sound } from '../../lib/sound'
import { useBigPull, type BigPullProps } from '../useBigPull'

// Keep in step with the deep-freeze and jolt timings in index.css.
const FLIP_AT = 2600
const END_AT = 3200
const CRACKS = [0.5, 0.68, 0.84] // when the ice cracks, as a share of FLIP_AT
const FROZEN_BY = 0.5

const CUES = [
  ...CRACKS.map((c, i) => [c * FLIP_AT, () => sound.iceCrack(i / 2)] as const),
  [FLIP_AT, sound.shatter] as const,
]

type Point = [number, number]
/** A line that draws itself between two moments. Points are relative to the card's top left. */
interface Growth { points: Point[]; from: number; to: number; width: number }
interface Shard { points: Point[]; cx: number; cy: number; vx: number; vy: number; spin: number; shade: number }

const rand = (min: number, max: number) => min + Math.random() * (max - min)

function edgePoint(w: number, h: number): Point {
  const d = Math.random() * 2 * (w + h)
  if (d < w) return [d, 0]
  if (d < w + h) return [w, d - w]
  if (d < 2 * w + h) return [d - w - h, h]
  return [0, d - 2 * w - h]
}

/** Feathery frost creeping in from the edges, with side branches at crystal angles. */
function makeFrost(w: number, h: number): Growth[] {
  const lines: Growth[] = []
  for (let i = 0; i < 44; i++) {
    const [x, y] = edgePoint(w, h)
    const angle = Math.atan2(h / 2 - y, w / 2 - x) + rand(-0.6, 0.6)
    const length = w * rand(0.18, 0.62)
    const from = rand(0, 0.2)
    const to = from + rand(0.18, 0.28)
    const steps = 7
    const stem: Point[] = [[x, y]]
    for (let s = 1; s <= steps; s++) {
      const [px, py] = stem[s - 1]
      const a = angle + rand(-0.16, 0.16)
      stem.push([px + (Math.cos(a) * length) / steps, py + (Math.sin(a) * length) / steps])
      if (s === steps) continue
      const start = from + ((to - from) * s) / steps
      for (const side of [-1, 1]) {
        const b = angle + side * (Math.PI / 3)
        const reach = length * 0.3 * (1 - s / steps)
        lines.push({ points: [stem[s], [stem[s][0] + Math.cos(b) * reach, stem[s][1] + Math.sin(b) * reach]], from: start, to: start + 0.1, width: 0.7 })
      }
    }
    lines.push({ points: stem, from, to, width: 1.2 })
  }
  return lines
}

/** Three impacts, each throwing jagged cracks across the card. */
function makeCracks(w: number, h: number): Growth[] {
  return CRACKS.flatMap((from, n) => {
    const ox = w * rand(0.25, 0.75)
    const oy = h * (0.25 + n * 0.25)
    const turn = Math.random() * Math.PI
    return Array.from({ length: 6 + n }, (_, i): Growth => {
      const angle = turn + (i / (6 + n)) * Math.PI * 2 + rand(-0.25, 0.25)
      const length = w * rand(0.45, 0.8) * (0.7 + n * 0.3)
      const points: Point[] = [[ox, oy]]
      for (let s = 1; s <= 7; s++) {
        const off = rand(-0.05, 0.05) * w
        const d = (length * s) / 7
        points.push([
          Math.min(w, Math.max(0, ox + Math.cos(angle) * d - Math.sin(angle) * off)),
          Math.min(h, Math.max(0, oy + Math.sin(angle) * d + Math.cos(angle) * off)),
        ])
      }
      return { points, from, to: from + 0.035, width: 1.6 + n * 0.5 }
    })
  })
}

function makeShards(w: number, h: number): Shard[] {
  const cols = 5, rows = 7
  const grid = Array.from({ length: rows + 1 }, (_, r) => Array.from({ length: cols + 1 }, (_, c): Point => [
    (w * c) / cols + (c > 0 && c < cols ? rand(-0.35, 0.35) * (w / cols) : 0),
    (h * r) / rows + (r > 0 && r < rows ? rand(-0.35, 0.35) * (h / rows) : 0),
  ]))
  const shards: Shard[] = []
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const a = grid[r][c], b = grid[r][c + 1], d = grid[r + 1][c], e = grid[r + 1][c + 1]
    for (const tri of [[a, b, d], [b, e, d]]) {
      const cx = (tri[0][0] + tri[1][0] + tri[2][0]) / 3
      const cy = (tri[0][1] + tri[1][1] + tri[2][1]) / 3
      const power = rand(1.6, 4.2)
      shards.push({
        points: tri.map(([x, y]) => [x - cx, y - cy]), cx, cy,
        vx: (cx - w / 2) * power + rand(-0.3, 0.3) * w, vy: (cy - h / 2) * power - 0.5 * h,
        spin: rand(-9, 9), shade: rand(0.45, 0.95),
      })
    }
  }
  return shards
}

/** Traces the part of a line that has grown so far. */
function trace(g: CanvasRenderingContext2D, { points, from, to }: Growth, p: number) {
  const reach = Math.min(1, (p - from) / (to - from)) * (points.length - 1)
  g.moveTo(...points[0])
  for (let i = 1; i < points.length && i - 1 < reach; i++) {
    const part = Math.min(1, reach - (i - 1))
    const [ax, ay] = points[i - 1], [bx, by] = points[i]
    g.lineTo(ax + (bx - ax) * part, ay + (by - ay) * part)
  }
}

/** Epic: frost creeps over the card, the ice cracks three times, then shatters as it flips. */
export function DeepFreeze({ target, onFlip, onDone }: BigPullProps) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const skip = useBigPull({ flipAt: FLIP_AT, endAt: END_AT, onFlip, onDone, cues: CUES })

  useEffect(() => sound.wind(FLIP_AT / 1000, 0.07), [])

  useEffect(() => {
    const el = canvas.current
    const g = el?.getContext('2d')
    if (!el || !g) return
    const ratio = Math.min(2, devicePixelRatio)
    el.width = innerWidth * ratio
    el.height = innerHeight * ratio

    const { width: w, height: h } = target.getBoundingClientRect()
    const thick = Math.max(0.5, w / 200) // line weights scale with the card
    const frost = makeFrost(w, h)
    const cracks = makeCracks(w, h)
    const shards = makeShards(w, h)
    let frame = 0
    const start = performance.now()

    const draw = (now: number) => {
      const t = Math.max(0, now - start)
      const p = t / FLIP_AT
      const box = target.getBoundingClientRect()
      g.setTransform(ratio, 0, 0, ratio, 0, 0)
      g.globalAlpha = 1
      g.clearRect(0, 0, innerWidth, innerHeight)
      g.translate(box.left, box.top)
      g.lineCap = 'round'

      if (p < 1) {
        const cover = Math.min(1, p / FROZEN_BY)
        const ice = g.createLinearGradient(0, 0, w, h)
        ice.addColorStop(0, '#f2fbff')
        ice.addColorStop(0.45, '#8fd3f5')
        ice.addColorStop(0.55, '#d9f3ff')
        ice.addColorStop(1, '#5fb3e0')
        g.globalAlpha = cover ** 2 * 0.62
        g.fillStyle = ice
        g.beginPath()
        g.roundRect(-3 * thick, -3 * thick, w + 6 * thick, h + 6 * thick, w * 0.05)
        g.fill()

        g.strokeStyle = '#f4fcff'
        for (const width of [0.7, 1.2]) {
          g.globalAlpha = width < 1 ? 0.6 : 0.85
          g.lineWidth = width * thick
          g.beginPath()
          for (const line of frost) if (line.width === width && p > line.from) trace(g, line, p)
          g.stroke()
        }

        // Each crack is a dark split with a bright lip, so it reads as depth.
        g.globalAlpha = 1
        for (const line of cracks) {
          if (p <= line.from) continue
          for (const [color, width, shift] of [['#0a3350', line.width * 1.7, 0], ['#ffffff', line.width, -thick]] as const) {
            g.strokeStyle = color
            g.lineWidth = width * thick
            g.save()
            g.translate(shift, shift)
            g.beginPath()
            trace(g, line, p)
            g.stroke()
            g.restore()
          }
        }
      } else {
        const age = (t - FLIP_AT) / 1000
        const fade = Math.max(0, 1 - (t - FLIP_AT) / (END_AT - FLIP_AT))
        const mist = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, h * (0.6 + age * 2))
        mist.addColorStop(0, 'rgb(225 245 255 / 0.75)')
        mist.addColorStop(1, 'rgb(150 215 255 / 0)')
        g.globalAlpha = fade ** 1.5
        g.fillStyle = mist
        g.fillRect(-innerWidth, -innerHeight, innerWidth * 3, innerHeight * 3)
        g.lineWidth = thick
        g.strokeStyle = '#ffffff'
        for (const s of shards) {
          g.save()
          g.translate(s.cx + s.vx * age, s.cy + s.vy * age + h * 2.4 * age * age)
          g.rotate(s.spin * age)
          g.beginPath()
          s.points.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)))
          g.closePath()
          g.globalAlpha = fade * s.shade
          g.fillStyle = '#a9defa'
          g.fill()
          g.globalAlpha = fade
          g.stroke()
          g.restore()
        }
      }
      frame = requestAnimationFrame(draw)
    }
    frame = requestAnimationFrame(draw)
    return () => cancelAnimationFrame(frame)
  }, [target])

  const box = target.getBoundingClientRect()
  return (
    <div
      className="deep-freeze"
      onClick={skip}
      style={{ '--x': `${box.left + box.width / 2}px`, '--y': `${box.top + box.height / 2}px`, '--r': `${box.height * 0.6}px` } as CSSProperties}
    >
      <canvas ref={canvas} aria-hidden="true" />
    </div>
  )
}
