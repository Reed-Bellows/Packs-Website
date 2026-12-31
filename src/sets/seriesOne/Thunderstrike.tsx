import { useEffect, useRef, type CSSProperties } from 'react'
import { PlayerArt } from '../../components/PlayerArt'
import { TeamMark } from '../../components/PlayerCard'
import { RARITY_INFO } from '../../data/cards'
import { TEAMS } from '../../data/teams'
import { sound } from '../../lib/sound'
import { useBigPull, type BigPullProps } from '../useBigPull'

// Milliseconds. The CSS reads the same numbers through --at, so picture and sound stay together.
const WARNINGS = [550, 1200] // white strikes on either side of the field
const CHARGE = 1700 // red builds in the clouds over midfield
const STRIKE = 2500 // the big red bolt
const OVERALL = 3100
const NAME = 3600
const FLASH = 4300
const FLIP_AT = 4450
const END_AT = 4950

const CUES = [
  ...WARNINGS.map((ms, i) => [ms, () => sound.thunder(0.4 + i * 0.2)] as const),
  [CHARGE, () => sound.charge((STRIKE - CHARGE) / 1000)],
  [STRIKE, () => { sound.clang(1); sound.thunder(1) }],
  [STRIKE + 250, sound.zap],
  [OVERALL, sound.slam],
  [NAME, sound.slam],
  [FLASH, sound.roar],
] as const

/** Where each bolt lands, as shares of the screen. The last is the big one, at the player's feet. */
const TARGETS: readonly [number, number][] = [[0.22, 0.74], [0.8, 0.72], [0.5, 0.86]]
const TIMES = [...WARNINGS, STRIKE]

const at = (ms: number) => ({ '--at': `${ms}ms` }) as CSSProperties
const rand = (min: number, max: number) => min + Math.random() * (max - min)

type Point = [number, number]

/** A jagged bolt from the clouds to the ground, with a few forks. */
function makeBolt(x: number, y: number, w: number, h: number): Point[][] {
  const main: Point[] = [[x + rand(-0.15, 0.15) * w, h * 0.1]]
  const steps = 14
  for (let s = 1; s <= steps; s++) {
    const [px] = main[s - 1]
    const k = s / steps
    main.push(s === steps ? [x, y] : [px + rand(-0.045, 0.045) * w + (x - px) * 0.18, h * 0.1 + (y - h * 0.1) * k])
  }
  const forks = Array.from({ length: 4 }, () => {
    const from = 2 + Math.floor(Math.random() * (steps - 5))
    const fork: Point[] = [main[from]]
    const side = Math.random() < 0.5 ? -1 : 1
    for (let s = 1; s <= 4; s++) {
      const [px, py] = fork[s - 1]
      fork.push([px + side * rand(0.01, 0.04) * w, py + rand(0.025, 0.05) * h])
    }
    return fork
  })
  return [main, ...forks]
}

function useStorm() {
  const canvas = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const el = canvas.current
    const g = el?.getContext('2d')
    if (!el || !g) return
    const ratio = Math.min(1.5, devicePixelRatio)
    const w = innerWidth, h = innerHeight
    el.width = w * ratio
    el.height = h * ratio
    g.scale(ratio, ratio)
    g.lineCap = 'round'
    g.lineJoin = 'round'

    const bolts = TARGETS.map(([x, y]) => makeBolt(x * w, y * h, w, h))
    const drops = Array.from({ length: Math.round(Math.min(340, 120 + w / 6)) }, () => ({ x: Math.random() * w, y: Math.random() * h, depth: Math.random() }))
    const feet: Point = [TARGETS[2][0] * w, TARGETS[2][1] * h]
    let frame = 0
    const start = performance.now()
    let last = start

    const strokeBolt = (lines: Point[][], color: string, glow: string, width: number) => {
      g.strokeStyle = color
      g.shadowColor = glow
      g.shadowBlur = width * 6
      lines.forEach((line, i) => {
        g.lineWidth = i === 0 ? width : width * 0.45
        g.beginPath()
        line.forEach(([x, y], j) => (j ? g.lineTo(x, y) : g.moveTo(x, y)))
        g.stroke()
      })
      g.shadowBlur = 0
    }

    const draw = (now: number) => {
      const t = Math.max(0, now - start)
      const dt = Math.min(0.04, Math.max(0, now - last) / 1000)
      last = now
      g.clearRect(0, 0, w, h)

      // Rain, slanting, heavier up close.
      g.strokeStyle = '#a9b8c8'
      for (const d of drops) {
        const speed = (900 + d.depth * 900) * (h / 800)
        d.y += speed * dt
        d.x -= speed * 0.18 * dt
        if (d.y > h) { d.y = -20; d.x = Math.random() * (w + 100) }
        g.globalAlpha = 0.15 + d.depth * 0.3
        g.lineWidth = 0.6 + d.depth * 1.2
        g.beginPath()
        g.moveTo(d.x, d.y)
        g.lineTo(d.x + speed * 0.0045, d.y - speed * 0.025)
        g.stroke()
      }

      // Each bolt flickers for a moment and lights up the whole sky.
      TIMES.forEach((ms, i) => {
        const age = t - ms
        const big = i === TIMES.length - 1
        const life = big ? 420 : 260
        if (age < 0 || age > life) return
        const flicker = age < 60 || (age > 110 && age < 170) || (big && age > 230 && age < 300)
        g.globalAlpha = (1 - age / life) * (big ? 0.85 : 0.4)
        g.fillStyle = big ? '#ffd9dc' : '#dfe8ff'
        g.fillRect(0, 0, w, h)
        if (!flicker) return
        g.globalAlpha = 1
        if (big) {
          strokeBolt(bolts[i], '#ff3344', '#ff3344', 16)
          strokeBolt(bolts[i], '#fff3f3', '#ff8a8a', 5)
        } else {
          strokeBolt(bolts[i], '#cfe0ff', '#9fc0ff', 6)
          strokeBolt(bolts[i], '#ffffff', '#ffffff', 2)
        }
      })

      // After the big strike, red electricity keeps crackling round the player.
      if (t > STRIKE + 200 && t < FLASH) {
        g.globalAlpha = 0.9
        g.strokeStyle = '#ff5566'
        g.shadowColor = '#ff3344'
        g.shadowBlur = 10
        g.lineWidth = 1.6
        const arcs = 3 + Math.floor(Math.random() * 3)
        for (let a = 0; a < arcs; a++) {
          const angle = Math.random() * Math.PI * 2
          const r = rand(0.04, 0.16) * h
          let [x, y] = [feet[0] + Math.cos(angle) * r * 0.6, feet[1] - h * rand(0.05, 0.45)]
          g.beginPath()
          g.moveTo(x, y)
          for (let s = 0; s < 5; s++) {
            x += rand(-0.025, 0.025) * h
            y += rand(-0.025, 0.025) * h
            g.lineTo(x, y)
          }
          g.stroke()
        }
        g.shadowBlur = 0
      }
      frame = requestAnimationFrame(draw)
    }
    frame = requestAnimationFrame(draw)
    return () => cancelAnimationFrame(frame)
  }, [])
  return canvas
}

/** Series One Boss: a storm over the stadium, two warning strikes, then a red bolt delivers the player. */
export function Thunderstrike({ card, onFlip, onDone }: BigPullProps) {
  const team = TEAMS[card.player.team]
  const skip = useBigPull({ flipAt: FLIP_AT, endAt: END_AT, onFlip, onDone, cues: CUES })
  const storm = useStorm()
  useEffect(() => sound.rain(FLASH / 1000), [])

  return (
    <div className="walkout thunderstrike" onClick={skip} style={{ '--rarity': RARITY_INFO[card.rarity].color, '--strike': `${STRIKE}ms` } as CSSProperties}>
      <div className="walkout-scene thunder-scene" style={at(FLASH)}>
        <div className="thunder-clouds"><i /><i /></div>
        <div className="thunder-charge" style={at(CHARGE)} />
        <svg className="thunder-stadium" viewBox="0 0 400 120" preserveAspectRatio="none" aria-hidden="true">
          <path d="M0 120V58l40-14h320l40 14v62z" fill="#0b0d10" />
          <path d="M0 70l40-12h320l40 12" fill="none" stroke="#1a1e24" strokeWidth="3" />
          <g fill="#0b0d10">
            <rect x="34" y="0" width="5" height="50" /><rect x="22" y="0" width="29" height="12" rx="2" />
            <rect x="361" y="0" width="5" height="50" /><rect x="349" y="0" width="29" height="12" rx="2" />
          </g>
          <g className="thunder-lamps" style={at(STRIKE)} fill="#ff3344">
            <rect x="24" y="2" width="25" height="8" rx="1.5" /><rect x="351" y="2" width="25" height="8" rx="1.5" />
          </g>
        </svg>
        <div className="thunder-field" />
        <div className="thunder-scorch" style={at(STRIKE)} />
        <div className="thunder-player" style={at(STRIKE + 150)}><PlayerArt player={card.player} /></div>
        <div className="thunder-smoke" style={at(STRIKE + 200)}><i /><i /></div>
        <canvas ref={storm} className="thunder-canvas" aria-hidden="true" />
        <p className="boss-overall thunder-overall display" style={at(OVERALL)}>{card.overall}<small>{card.player.position}</small></p>
        <div className="boss-name display" style={at(NAME)}>
          <TeamMark team={team} className="walkout-mark" />
          <span><small>{card.player.first}</small>{card.player.last}</span>
        </div>
        <span className="walkout-skip">Tap to skip</span>
      </div>
      <div className="walkout-flash boss-flash" style={at(FLASH)} />
    </div>
  )
}
