import { useEffect, useRef, type CSSProperties, type RefObject } from 'react'
import { PlayerArt } from '../../components/PlayerArt'
import { TeamMark } from '../../components/PlayerCard'
import { TEAMS } from '../../data/teams'
import { sound } from '../../lib/sound'
import { useBigPull, type BigPullProps } from '../useBigPull'

// Milliseconds. The CSS reads the same numbers through --at.
const POSITION = 1150
const ERUPT = 1600 // the volcano blows
const TEAM = 2100
const RISE = 2450 // the player rises out of the lava
const FLASH = 3800
const FLIP_AT = 3950
const END_AT = 4450

const CUES = [
  [POSITION, sound.slam],
  [ERUPT, sound.eruption],
  [TEAM, sound.slam],
  [RISE, () => sound.crackle(1)],
  [FLASH, sound.whoomp],
] as const

/** Where the crater sits in the volcano's 400 x 220 drawing. */
const CRATER = { x: 200, y: 38, width: 400, height: 220 }

const at = (ms: number) => ({ '--at': `${ms}ms` }) as CSSProperties
const rand = (min: number, max: number) => min + Math.random() * (max - min)

interface Bomb { x: number; y: number; vx: number; vy: number; born: number; size: number }
interface Puff { x: number; y: number; vx: number; vy: number; born: number; size: number }

/** Lava bombs and smoke thrown from the crater, and embers drifting the whole time. */
function useEruption(volcano: RefObject<SVGSVGElement | null>) {
  const canvas = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const el = canvas.current
    const g = el?.getContext('2d')
    const mountain = volcano.current
    if (!el || !g || !mountain) return
    const ratio = Math.min(1.5, devicePixelRatio)
    const w = innerWidth, h = innerHeight
    el.width = w * ratio
    el.height = h * ratio
    g.scale(ratio, ratio)

    const box = mountain.getBoundingClientRect()
    const cx = box.left + (box.width * CRATER.x) / CRATER.width
    const cy = box.top + (box.height * CRATER.y) / CRATER.height
    const scale = h / 800 // speeds are tuned for an 800px-tall screen
    const gravity = 1500 * scale
    const bombs: Bomb[] = []
    const smoke: Puff[] = []
    const embers = Array.from({ length: 60 }, () => ({ x: Math.random() * w, y: Math.random() * h, speed: rand(20, 70), sway: Math.random() * 6, size: rand(1, 2.4) }))
    let frame = 0
    let lastSpawn = ERUPT
    const start = performance.now()
    let last = start

    const draw = (now: number) => {
      const t = Math.max(0, now - start)
      const dt = Math.min(0.04, Math.max(0, now - last) / 1000)
      last = now
      g.clearRect(0, 0, w, h)

      // A thick burst at the eruption, then a steady fountain.
      if (t >= ERUPT && t < FLASH) {
        const since = t - ERUPT
        const gap = since < 500 ? 6 : 28
        while (lastSpawn < t) {
          lastSpawn += gap
          const big = since < 500
          bombs.push({
            x: cx + rand(-0.02, 0.02) * box.width, y: cy,
            vx: rand(-1, 1) * (big ? 520 : 300) * scale, vy: -rand(big ? 700 : 520, big ? 1250 : 950) * scale,
            born: t, size: rand(2.5, big ? 7 : 5) * scale,
          })
          if (Math.random() < 0.25) smoke.push({ x: cx, y: cy, vx: rand(-40, 40) * scale, vy: -rand(80, 170) * scale, born: t, size: rand(30, 60) * scale })
        }
      }

      // Smoke billows up and out behind the lava.
      for (const s of smoke) {
        const age = (t - s.born) / 1000
        s.x += s.vx * dt
        s.y += s.vy * dt
        const r = s.size * (1 + age * 1.6)
        g.globalAlpha = Math.max(0, 0.38 - age * 0.12)
        const puff = g.createRadialGradient(s.x, s.y, 0, s.x, s.y, r)
        puff.addColorStop(0, '#5a2a1c')
        puff.addColorStop(1, 'rgb(30 12 8 / 0)')
        g.fillStyle = puff
        g.beginPath()
        g.arc(s.x, s.y, r, 0, Math.PI * 2)
        g.fill()
      }

      // Lava bombs: white-hot when thrown, cooling to dark red as they fall.
      g.shadowColor = '#ff5a00'
      g.shadowBlur = 12
      for (const b of bombs) {
        const age = (t - b.born) / 1000
        if (b.y > h + 20) continue
        b.vy += gravity * dt
        b.x += b.vx * dt
        b.y += b.vy * dt
        const cool = Math.min(1, age / 1.6)
        g.globalAlpha = 1 - cool * 0.35
        g.fillStyle = `hsl(${48 - 40 * cool} 100% ${82 - 50 * cool}%)`
        g.beginPath()
        g.arc(b.x, b.y, b.size, 0, Math.PI * 2)
        g.fill()
      }

      g.shadowBlur = 6
      for (const e of embers) {
        e.y -= e.speed * dt * (t > ERUPT ? 2.2 : 1)
        if (e.y < -10) { e.y = h + 10; e.x = Math.random() * w }
        g.globalAlpha = 0.7
        g.fillStyle = '#ffb347'
        g.beginPath()
        g.arc(e.x + Math.sin(t / 600 + e.sway) * 12, e.y, e.size, 0, Math.PI * 2)
        g.fill()
      }
      g.shadowBlur = 0
      frame = requestAnimationFrame(draw)
    }
    frame = requestAnimationFrame(draw)
    return () => cancelAnimationFrame(frame)
  }, [volcano])
  return canvas
}

/** Legendary: a volcano rumbles and erupts, and the player rises out of the lava. */
export function Eruption({ card, onFlip, onDone }: BigPullProps) {
  const team = TEAMS[card.player.team]
  const skip = useBigPull({ flipAt: FLIP_AT, endAt: END_AT, onFlip, onDone, cues: CUES })
  const volcano = useRef<SVGSVGElement>(null)
  const lava = useEruption(volcano)
  useEffect(() => sound.rumble(ERUPT / 1000 + 0.1), [])

  return (
    <div className="walkout eruption" onClick={skip} style={{ '--rarity': '#ff8a2a' } as CSSProperties}>
      <div className="walkout-scene" style={at(FLASH)}>
        <div className="eruption-world" style={at(ERUPT)}>
          <div className="eruption-sky" style={at(ERUPT)} />
          <svg ref={volcano} className="eruption-volcano" viewBox={`0 0 ${CRATER.width} ${CRATER.height}`} aria-hidden="true">
            <defs>
              <radialGradient id="eruption-crater" cx="50%" cy="20%" r="40%">
                <stop offset="0" stopColor="#ffd36b" />
                <stop offset="0.4" stopColor="#ff5a14" />
                <stop offset="1" stopColor="#ff5a14" stopOpacity="0" />
              </radialGradient>
            </defs>
            <ellipse className="eruption-glow" style={at(ERUPT)} cx="200" cy="40" rx="90" ry="60" fill="url(#eruption-crater)" />
            <path d="M0 220 L120 95 Q150 62 172 40 L228 40 Q250 62 280 95 L400 220 Z" fill="#1a0b08" />
            <path d="M172 40 Q200 50 228 40 Q200 34 172 40 Z" fill="#ffb347" />
            <g className="eruption-streams" style={at(ERUPT)} fill="none" stroke="#ff7a1a" strokeWidth="5" strokeLinecap="round">
              <path pathLength="1" d="M182 44 Q170 80 150 108 Q132 132 120 170 Q112 196 96 220" />
              <path pathLength="1" d="M205 46 Q210 90 204 130 Q198 170 210 220" />
              <path pathLength="1" d="M220 44 Q240 76 262 104 Q284 134 296 176 Q304 202 318 220" />
            </g>
          </svg>
          <canvas ref={lava} className="eruption-canvas" aria-hidden="true" />
          <div className="eruption-player" style={at(RISE)}><PlayerArt player={card.player} /></div>
          <div className="eruption-pool" />
        </div>
        <p className="walkout-pos display" style={at(POSITION)}>{card.player.position}</p>
        <div className="walkout-team display" style={at(TEAM)}>
          <TeamMark team={team} className="walkout-mark" />
          <span><small>{team.place}</small>{team.name}</span>
        </div>
        <span className="walkout-skip">Tap to skip</span>
      </div>
      <div className="walkout-flash" style={at(FLASH)} />
    </div>
  )
}
