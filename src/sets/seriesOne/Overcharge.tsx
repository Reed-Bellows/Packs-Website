import { useEffect, useRef, type CSSProperties } from 'react'
import { RARITY_INFO } from '../../data/cards'
import { sound } from '../../lib/sound'
import { useBigPull, type BigPullProps } from '../useBigPull'

// Keep in step with the overcharge-dim and charge timings in index.css.
const FLIP_AT = 2600
const END_AT = 3150
const REDRAW_MS = 65 // how often the lightning changes shape

type Point = [number, number]
interface Bolt { points: Point[]; width: number }
const CUES = [[FLIP_AT, sound.release]] as const

/** A jagged line between two points. */
function jag([x1, y1]: Point, [x2, y2]: Point, rough: number): Point[] {
  const length = Math.hypot(x2 - x1, y2 - y1)
  const steps = Math.max(2, Math.round(length / 16))
  return Array.from({ length: steps + 1 }, (_, i) => {
    const t = i / steps
    const off = i === 0 || i === steps ? 0 : (Math.random() - 0.5) * rough
    const nx = -(y2 - y1) / (length || 1), ny = (x2 - x1) / (length || 1)
    return [x1 + (x2 - x1) * t + nx * off, y1 + (y2 - y1) * t + ny * off]
  })
}

/** The point a given distance around a rectangle's edge, clockwise from the top left. */
function onEdge(r: DOMRect, distance: number): Point {
  let d = distance % (2 * (r.width + r.height))
  if (d < r.width) return [r.left + d, r.top]
  d -= r.width
  if (d < r.height) return [r.right, r.top + d]
  d -= r.height
  if (d < r.width) return [r.right - d, r.bottom]
  return [r.left, r.bottom - (d - r.width)]
}

function makeBolts(r: DOMRect, progress: number): Bolt[] {
  const around = 2 * (r.width + r.height)
  const bolts: Bolt[] = []
  // Lightning crawling along the card's edge.
  for (let i = 0; i < 3 + progress * 8; i++) {
    const start = Math.random() * around
    const span = around * (0.08 + Math.random() * 0.14)
    const points: Point[] = []
    for (let s = 0; s < 6; s++)
      points.push(...jag(onEdge(r, start + (span * s) / 6), onEdge(r, start + (span * (s + 1)) / 6), 14 + progress * 12))
    bolts.push({ points, width: 1.5 + progress * 1.5 })
  }
  // Then it starts reaching out across the screen.
  const reach = Math.max(0, progress - 0.3) / 0.7
  for (let i = 0; i < reach * 7; i++) {
    const from = onEdge(r, Math.random() * around)
    const angle = Math.atan2(from[1] - (r.top + r.height / 2), from[0] - (r.left + r.width / 2)) + (Math.random() - 0.5)
    const far = reach * Math.max(innerWidth, innerHeight) * (0.2 + Math.random() * 0.4)
    const points = jag(from, [from[0] + Math.cos(angle) * far, from[1] + Math.sin(angle) * far], 50)
    bolts.push({ points, width: 2.5 })
    const fork = points[Math.floor(points.length * 0.5)]
    const turn = angle + (Math.random() < 0.5 ? -0.7 : 0.7)
    bolts.push({ points: jag(fork, [fork[0] + Math.cos(turn) * far * 0.35, fork[1] + Math.sin(turn) * far * 0.35], 30), width: 1.2 })
  }
  return bolts
}

/** Epic: lightning builds around the card in the row until it snaps over with a shockwave. */
export function Overcharge({ card, target, onFlip, onDone }: BigPullProps) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const { color } = RARITY_INFO[card.rarity]
  const skip = useBigPull({ flipAt: FLIP_AT, endAt: END_AT, onFlip, onDone, cues: CUES })

  useEffect(() => sound.charge(FLIP_AT / 1000), [])

  useEffect(() => {
    const el = canvas.current
    const g = el?.getContext('2d')
    if (!el || !g) return
    const ratio = Math.min(2, devicePixelRatio)
    el.width = innerWidth * ratio
    el.height = innerHeight * ratio
    g.scale(ratio, ratio)
    g.lineJoin = 'round'

    let bolts: Bolt[] = []
    let redrawAt = 0
    let frame = 0
    const start = performance.now()
    const draw = (now: number) => {
      const t = Math.max(0, now - start)
      const box = target.getBoundingClientRect()
      g.clearRect(0, 0, innerWidth, innerHeight)
      g.globalCompositeOperation = 'lighter'
      if (t < FLIP_AT) {
        if (t >= redrawAt) {
          bolts = makeBolts(box, t / FLIP_AT)
          redrawAt = t + REDRAW_MS
        }
        for (const { points, width } of bolts) {
          g.beginPath()
          points.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)))
          // Wide and faint, then thin and white: a glow without a costly blur.
          for (const [w, alpha, stroke] of [[width * 7, 0.18, color], [width * 3, 0.5, color], [width, 1, '#fff']] as const) {
            g.lineWidth = w
            g.globalAlpha = alpha
            g.strokeStyle = stroke
            g.stroke()
          }
        }
      } else {
        const p = Math.min(1, (t - FLIP_AT) / (END_AT - FLIP_AT))
        const eased = 1 - (1 - p) ** 3
        const radius = box.width * 0.5 + eased * Math.max(innerWidth, innerHeight) * 0.6
        g.strokeStyle = color
        for (const [w, alpha] of [[60, 0.16], [22, 0.35], [5, 0.9]] as const) {
          g.beginPath()
          g.arc(box.left + box.width / 2, box.top + box.height / 2, radius, 0, Math.PI * 2)
          g.lineWidth = w * (1 - p * 0.7)
          g.globalAlpha = alpha * (1 - p)
          g.stroke()
        }
      }
      frame = requestAnimationFrame(draw)
    }
    frame = requestAnimationFrame(draw)
    return () => cancelAnimationFrame(frame)
  }, [target, color])

  const box = target.getBoundingClientRect()
  return (
    <div
      className="overcharge"
      onClick={skip}
      style={{ '--x': `${box.left + box.width / 2}px`, '--y': `${box.top + box.height / 2}px`, '--r': `${box.height * 0.55}px` } as CSSProperties}
    >
      <canvas ref={canvas} aria-hidden="true" />
    </div>
  )
}
