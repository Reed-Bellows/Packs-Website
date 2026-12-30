import { useEffect, useImperativeHandle, useRef, type Ref } from 'react'

export interface ParticlesHandle {
  /** Origin is in viewport pixels. */
  burst: (x: number, y: number, colors: string[], count: number, speed: number) => void
}

interface Bit {
  x: number; y: number; vx: number; vy: number
  size: number; spin: number; angle: number
  life: number; decay: number; color: string
}

/** Full-screen foil confetti. The loop only runs while there is something to draw. */
export function Particles({ ref }: { ref: Ref<ParticlesHandle> }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const bits = useRef<Bit[]>([])
  const frame = useRef(0)

  useEffect(() => () => {
    cancelAnimationFrame(frame.current)
    frame.current = 0
    bits.current = []
  }, [])

  useImperativeHandle(ref, () => ({
    burst(x, y, colors, count, speed) {
      const el = canvas.current
      const g = el?.getContext('2d')
      if (!el || !g) return

      for (let i = 0; i < count; i++) {
        const dir = Math.random() * Math.PI * 2
        const v = speed * (0.25 + Math.random() ** 2)
        bits.current.push({
          x, y, vx: Math.cos(dir) * v, vy: Math.sin(dir) * v - speed * 0.25,
          size: 2 + Math.random() * 6, spin: (Math.random() - 0.5) * 14, angle: dir,
          life: 1, decay: 0.45 + Math.random() * 0.6,
          color: colors[Math.floor(Math.random() * colors.length)],
        })
      }
      if (frame.current) return

      let last = performance.now()
      const draw = (now: number) => {
        const dt = Math.min(0.04, Math.max(0, now - last) / 1000)
        last = now
        const ratio = Math.min(2, devicePixelRatio)
        const w = innerWidth, h = innerHeight
        if (el.width !== Math.round(w * ratio) || el.height !== Math.round(h * ratio)) {
          el.width = Math.round(w * ratio)
          el.height = Math.round(h * ratio)
        }
        g.setTransform(ratio, 0, 0, ratio, 0, 0)
        g.clearRect(0, 0, w, h)
        const drag = Math.exp(-2.2 * dt)
        bits.current = bits.current.filter((b) => b.life > 0 && b.y < h + 20)
        for (const b of bits.current) {
          b.vx *= drag
          b.vy = b.vy * drag + 620 * dt
          b.x += b.vx * dt
          b.y += b.vy * dt
          b.angle += b.spin * dt
          b.life -= b.decay * dt
          g.save()
          g.translate(b.x, b.y)
          g.rotate(b.angle)
          g.scale(1, Math.cos(b.angle * 2)) // flutter, so it reads as foil
          g.globalAlpha = Math.max(0, Math.min(1, b.life * 2))
          g.fillStyle = b.color
          g.fillRect(-b.size / 2, -b.size / 3, b.size, b.size / 1.5)
          g.restore()
        }
        frame.current = bits.current.length ? requestAnimationFrame(draw) : 0
        if (!frame.current) g.clearRect(0, 0, w, h)
      }
      frame.current = requestAnimationFrame(draw)
    },
  }), [])

  return <canvas ref={canvas} className="pointer-events-none fixed inset-0 z-40 h-full w-full" aria-hidden="true" />
}
