import { useEffect, useRef, type CSSProperties } from 'react'
import { PlayerArt } from '../../components/PlayerArt'
import { TeamMark } from '../../components/PlayerCard'
import { TEAMS } from '../../data/teams'
import { sound } from '../../lib/sound'
import { useBigPull, type BigPullProps } from '../useBigPull'

// Milliseconds. The CSS reads the same numbers through --at.
const POSITION = 1150
const TEAM = 2050
const CLEAR = 2650 // the blizzard dies down and the player is revealed
const FLASH = 3800
const FLIP_AT = 3950
const END_AT = 4450

const CUES = [
  [POSITION, sound.slam],
  [TEAM, sound.slam],
  [CLEAR, sound.chill],
  [FLASH, sound.shatter],
] as const

const at = (ms: number) => ({ '--at': `${ms}ms` }) as CSSProperties

function useBlizzard() {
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
    g.strokeStyle = '#f3fbff'
    // depth: 0 far, 1 near
    const flakes = Array.from({ length: Math.round(Math.min(420, 160 + w / 5)) }, () => ({
      x: Math.random() * w, y: Math.random() * h, depth: Math.random(), sway: Math.random() * 7,
    }))
    let frame = 0
    const start = performance.now()
    let last = start
    const draw = (now: number) => {
      const t = Math.max(0, now - start)
      const dt = Math.min(0.04, Math.max(0, now - last) / 1000)
      last = now
      // Full gale until the storm clears, then a gentle snowfall.
      const calm = Math.min(1, Math.max(0, (t - CLEAR) / 700))
      const gale = 1 - calm * calm * (3 - 2 * calm)
      g.clearRect(0, 0, w, h)
      for (const f of flakes) {
        const near = 0.35 + f.depth
        const vx = (-1500 * gale + Math.sin(t / 900 + f.sway) * 30) * near
        const vy = (90 + 330 * gale) * near
        f.x += vx * dt
        f.y += vy * dt
        if (f.x < -60) f.x = w + Math.random() * 60
        if (f.y > h + 10) { f.y = -10; f.x = Math.random() * (w + 60) }
        g.globalAlpha = 0.25 + f.depth * 0.65
        g.lineWidth = 1 + f.depth * 3
        g.beginPath()
        g.moveTo(f.x, f.y)
        g.lineTo(f.x - vx * 0.028, f.y - vy * 0.028 * gale + 0.01)
        g.stroke()
      }
      frame = requestAnimationFrame(draw)
    }
    frame = requestAnimationFrame(draw)
    return () => cancelAnimationFrame(frame)
  }, [])
  return canvas
}

/** Legendary: a blizzard swallows the screen, then clears to reveal the player on a frozen field. */
export function Whiteout({ card, onFlip, onDone }: BigPullProps) {
  const team = TEAMS[card.player.team]
  const skip = useBigPull({ flipAt: FLIP_AT, endAt: END_AT, onFlip, onDone, cues: CUES })
  const snow = useBlizzard()
  useEffect(() => sound.wind(CLEAR / 1000 + 0.6, 0.2), [])

  return (
    <div className="walkout whiteout" onClick={skip} style={{ '--rarity': '#a9e4ff' } as CSSProperties}>
      <div className="walkout-scene" style={at(FLASH)}>
        <div className="whiteout-aurora"><i /><i /></div>
        <svg className="whiteout-posts" viewBox="0 0 400 300" aria-hidden="true">
          <g fill="none" stroke="#9fc9de" strokeWidth="9" strokeLinecap="round">
            <path d="M200 300V205M70 205h260M70 205V20M330 205V20" />
          </g>
          <path d="M66 210h268l-8 5-5 24-7-22-14-2-6 34-8-33-22-1-7 20-6-21-34 0-8 30-7-30-24 0-6 18-7-18-26 1-8 36-7-35-20 1-6 22-7-24z" fill="#e6f7ff" opacity="0.9" />
        </svg>
        <div className="whiteout-ground" />
        <p className="walkout-pos display" style={at(POSITION)}>{card.player.position}</p>
        <div className="whiteout-player" style={at(CLEAR)}><PlayerArt player={card.player} /></div>
        <div className="whiteout-ground whiteout-drift" />
        <div className="whiteout-fog" style={at(CLEAR)} />
        <canvas ref={snow} className="whiteout-snow" aria-hidden="true" />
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
