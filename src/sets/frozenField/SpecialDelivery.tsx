import { useEffect, useRef, type CSSProperties } from 'react'
import { PlayerArt } from '../../components/PlayerArt'
import { TeamMark } from '../../components/PlayerCard'
import { TEAMS } from '../../data/teams'
import { sound } from '../../lib/sound'
import { useBigPull, type BigPullProps } from '../useBigPull'

// Milliseconds. The CSS reads the same numbers through --at, so picture and sound stay together.
const LIGHTS = [250, 420, 590, 760, 930, 1100, 1270] // bulbs along the string, left to right
const DROP = 1300 // the present falls in...
const LAND = 1650 // ...and hits the snow
const SHAKES = [2000, 2400]
const OPEN = 2800 // the lid pops off
const RISE = 2900
const ORNAMENT = 3250
const TAG = 3500
const FLASH = 4050
const FLIP_AT = 4200
const END_AT = 4750

const CUES = [
  [LIGHTS[0], sound.doorbell],
  [LAND, sound.thud],
  ...SHAKES.map((ms) => [ms, sound.heartbeat] as const),
  [OPEN, sound.pop],
  [OPEN + 80, sound.bells],
  [ORNAMENT, sound.slam],
  [FLASH, sound.roar],
] as const

const BULBS = ['#ff3b4f', '#3ddc6a', '#ffcf3d', '#4fb4ff', '#ff3b4f', '#3ddc6a', '#ffcf3d']

const at = (ms: number) => ({ '--at': `${ms}ms` }) as CSSProperties

/** A soft, steady snowfall of round flakes. */
function useSnowfall() {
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
    g.fillStyle = '#fff'
    const flakes = Array.from({ length: Math.round(Math.min(260, 90 + w / 8)) }, () => ({
      x: Math.random() * w, y: Math.random() * h, depth: Math.random(), sway: Math.random() * 7,
    }))
    let frame = 0
    let last = performance.now()
    const draw = (now: number) => {
      const dt = Math.min(0.04, Math.max(0, now - last) / 1000)
      last = now
      g.clearRect(0, 0, w, h)
      for (const f of flakes) {
        const near = 0.3 + f.depth
        f.x += Math.sin(now / 1100 + f.sway) * 18 * near * dt
        f.y += 55 * near * dt
        if (f.y > h + 6) { f.y = -6; f.x = Math.random() * w }
        g.globalAlpha = 0.35 + f.depth * 0.6
        g.beginPath()
        g.arc(f.x, f.y, 1 + f.depth * 2.6, 0, Math.PI * 2)
        g.fill()
      }
      frame = requestAnimationFrame(draw)
    }
    frame = requestAnimationFrame(draw)
    return () => cancelAnimationFrame(frame)
  }, [])
  return canvas
}

/** Frozen Field Boss: a present drops onto the snow, bursts open, and the player rises out of it. */
export function SpecialDelivery({ card, onFlip, onDone }: BigPullProps) {
  const team = TEAMS[card.player.team]
  const skip = useBigPull({ flipAt: FLIP_AT, endAt: END_AT, onFlip, onDone, cues: CUES })
  const snow = useSnowfall()

  return (
    <div className="walkout delivery" onClick={skip} style={{ '--rarity': '#ff3b4f' } as CSSProperties}>
      <div className="walkout-scene delivery-scene" style={at(FLASH)}>
        <canvas ref={snow} className="delivery-snow" aria-hidden="true" />
        <svg className="delivery-lights" viewBox="0 0 700 90" preserveAspectRatio="none" aria-hidden="true">
          <path d="M-10 18 Q 175 80 350 30 T 710 22" fill="none" stroke="#173322" strokeWidth="3" />
        </svg>
        {LIGHTS.map((ms, i) => (
          <i
            key={ms}
            className="delivery-bulb"
            style={{ ...at(ms), '--bulb': BULBS[i], left: `${7 + i * 14.3}%`, top: `${[5.5, 9, 9.5, 6, 4.5, 4.3, 4][i]}%` } as CSSProperties}
          />
        ))}
        <div className="delivery-burst" style={at(OPEN)} aria-hidden="true" />
        <div className="delivery-ornament display" style={at(ORNAMENT)}>
          <b>{card.overall}</b>
          <small>{card.player.position}</small>
        </div>
        <div className="delivery-ground" />
        <div className="delivery-gift" style={at(DROP)}>
          <div className="delivery-shake" style={{ '--a': `${SHAKES[0]}ms`, '--b': `${SHAKES[1]}ms` } as CSSProperties}>
            <div className="delivery-player" style={at(RISE)}><PlayerArt player={card.player} /></div>
            <div className="delivery-box" aria-hidden="true" />
            <div className="delivery-lid" style={at(OPEN)} aria-hidden="true"><i className="delivery-bow" /></div>
          </div>
        </div>
        <div className="delivery-tag display" style={at(TAG)}>
          <TeamMark team={team} className="walkout-mark" />
          <span><small>{card.player.first}</small>{card.player.last}</span>
        </div>
        <span className="walkout-skip">Tap to skip</span>
      </div>
      <div className="walkout-flash delivery-flash" style={at(FLASH)} />
    </div>
  )
}
