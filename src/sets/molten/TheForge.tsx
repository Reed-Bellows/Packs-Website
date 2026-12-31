import { useEffect, useRef, type CSSProperties, type RefObject } from 'react'
import { PlayerArt } from '../../components/PlayerArt'
import { TeamMark } from '../../components/PlayerCard'
import { RARITY_INFO } from '../../data/cards'
import { TEAMS } from '../../data/teams'
import { sound } from '../../lib/sound'
import { useBigPull, type BigPullProps } from '../useBigPull'

// Milliseconds. The CSS reads the same numbers through --at, so picture and sound stay together.
const BELLOWS = [150, 600]
const POUR = 900 // molten metal starts pouring into the mould
const FILLED = 2250 // the pour stops
const STRIKES = [2450, 2900, 3350] // keep 450ms apart: the hammer swings on a 450ms loop in index.css
const COOL = 3700 // quenched: the metal cools and the player appears
const FLASH = 4600
const FLIP_AT = 4750
const END_AT = 5250

const CUES = [
  ...BELLOWS.map((ms) => [ms, sound.bellows] as const),
  [POUR, () => sound.pour((FILLED - POUR) / 1000)],
  ...STRIKES.map((ms) => [ms - 280, sound.swing] as const),
  ...STRIKES.map((ms, i) => [ms, () => sound.clang(i / 2)] as const),
  [COOL, sound.quench],
  [FLASH, sound.roar],
] as const

const at = (ms: number) => ({ '--at': `${ms}ms` }) as CSSProperties
const rand = (min: number, max: number) => min + Math.random() * (max - min)

interface Spark { x: number; y: number; vx: number; vy: number; born: number; size: number; hue: number }
interface Puff { x: number; y: number; vy: number; born: number; size: number; drift: number }

/** Sparks off each hammer strike, and steam when the metal is quenched. */
function useSparks(mould: RefObject<HTMLDivElement | null>) {
  const canvas = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const el = canvas.current
    const g = el?.getContext('2d')
    const box = mould.current?.getBoundingClientRect()
    if (!el || !g || !box) return
    const ratio = Math.min(1.5, devicePixelRatio)
    const w = innerWidth, h = innerHeight
    el.width = w * ratio
    el.height = h * ratio
    g.scale(ratio, ratio)

    const scale = h / 800 // speeds are tuned for an 800px-tall screen
    const hitX = box.left + box.width * 0.55, hitY = box.top + box.height / 2
    const sparks: Spark[] = STRIKES.flatMap((ms, n) => Array.from({ length: 45 + n * 20 }, (): Spark => {
      const angle = rand(-Math.PI, 0.15) // mostly up and out
      const speed = rand(250, 900 + n * 250) * scale
      return { x: hitX, y: hitY, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, born: ms, size: rand(1, 2.6), hue: rand(25, 55) }
    }))
    const steam: Puff[] = Array.from({ length: 26 }, (): Puff => ({
      x: box.left + box.width * rand(0.05, 0.95), y: box.top + box.height * rand(0.2, 0.9),
      vy: -rand(60, 160) * scale, born: COOL + rand(0, 500), size: rand(30, 70) * scale, drift: rand(-30, 30) * scale,
    }))
    let frame = 0
    const start = performance.now()

    const draw = (now: number) => {
      const t = Math.max(0, now - start)
      g.clearRect(0, 0, w, h)

      // A white-hot flash where the hammer lands.
      for (const ms of STRIKES) {
        const age = (t - ms) / 180
        if (age < 0 || age > 1) continue
        const flash = g.createRadialGradient(hitX, hitY, 0, hitX, hitY, box.width * 0.6)
        flash.addColorStop(0, 'rgb(255 248 220 / 0.95)')
        flash.addColorStop(1, 'rgb(255 140 40 / 0)')
        g.globalAlpha = 1 - age
        g.fillStyle = flash
        g.fillRect(hitX - box.width, hitY - box.width, box.width * 2, box.width * 2)
      }

      g.lineCap = 'round'
      g.shadowColor = '#ff7a1a'
      g.shadowBlur = 6
      for (const s of sparks) {
        const age = (t - s.born) / 1000
        if (age < 0 || age > 1.2) continue
        const x = s.x + s.vx * age, y = s.y + s.vy * age + 1300 * scale * age * age
        g.globalAlpha = 1 - age / 1.2
        g.strokeStyle = `hsl(${s.hue} 100% ${75 - age * 25}%)`
        g.lineWidth = s.size
        g.beginPath()
        g.moveTo(x, y)
        g.lineTo(x - s.vx * 0.025, y - (s.vy + 2600 * scale * age) * 0.025)
        g.stroke()
      }
      g.shadowBlur = 0

      for (const p of steam) {
        const age = (t - p.born) / 1000
        if (age < 0 || age > 1.6) continue
        const x = p.x + p.drift * age, y = p.y + p.vy * age, r = p.size * (1 + age * 1.4)
        const puff = g.createRadialGradient(x, y, 0, x, y, r)
        puff.addColorStop(0, 'rgb(235 230 225 / 0.55)')
        puff.addColorStop(1, 'rgb(235 230 225 / 0)')
        g.globalAlpha = Math.sin((Math.PI * age) / 1.6)
        g.fillStyle = puff
        g.beginPath()
        g.arc(x, y, r, 0, Math.PI * 2)
        g.fill()
      }
      frame = requestAnimationFrame(draw)
    }
    frame = requestAnimationFrame(draw)
    return () => cancelAnimationFrame(frame)
  }, [mould])
  return canvas
}

/** Molten Boss: metal is poured into a card mould, hammered three times and quenched to reveal the player. */
export function TheForge({ card, onFlip, onDone }: BigPullProps) {
  const team = TEAMS[card.player.team]
  const skip = useBigPull({ flipAt: FLIP_AT, endAt: END_AT, onFlip, onDone, cues: CUES })
  const mould = useRef<HTMLDivElement>(null)
  const sparks = useSparks(mould)
  const timing = {
    '--rarity': RARITY_INFO[card.rarity].color,
    '--pour': `${POUR}ms`, '--filled': `${FILLED}ms`, '--cool': `${COOL}ms`,
    '--s1': `${STRIKES[0]}ms`, '--s2': `${STRIKES[1]}ms`, '--s3': `${STRIKES[2]}ms`,
  } as CSSProperties

  return (
    <div className="walkout forge" onClick={skip} style={timing}>
      <div className="walkout-scene forge-scene" style={at(FLASH)}>
        {BELLOWS.map((ms) => <div key={ms} className="forge-huff" style={at(ms)} />)}
        <div className="forge-world">
          <div ref={mould} className="forge-mould">
            <div className="forge-stream" />
            <div className="forge-metal" />
            <div className="forge-steel" />
            <div className="forge-player"><PlayerArt player={card.player} /></div>
            <p className="forge-overall display" style={at(STRIKES[0])}>{card.overall}<small>{card.player.position}</small></p>
            <div className="forge-mark" style={at(STRIKES[1])}><TeamMark team={team} /></div>
          </div>
          <svg className="forge-hammer" viewBox="0 0 400 100" aria-hidden="true">
            <rect x="80" y="40" width="320" height="20" rx="8" fill="#5a3a26" />
            <rect x="372" y="38" width="28" height="24" rx="6" fill="#2a1a12" />
            <rect x="0" y="4" width="92" height="92" rx="8" fill="#3c3f46" />
            <rect x="0" y="4" width="16" height="92" rx="4" fill="#8a8f99" />
          </svg>
          <canvas ref={sparks} className="forge-canvas" aria-hidden="true" />
        </div>
        <div className="boss-name forge-name display" style={at(STRIKES[2])}>
          <TeamMark team={team} className="walkout-mark" />
          <span><small>{card.player.first}</small>{card.player.last}</span>
        </div>
        <span className="walkout-skip">Tap to skip</span>
      </div>
      <div className="walkout-flash boss-flash" style={at(FLASH)} />
    </div>
  )
}
