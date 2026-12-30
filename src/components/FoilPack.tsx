import {
  animate, motion, useMotionValue, useMotionValueEvent, useReducedMotion, useTransform,
} from 'motion/react'
import { useEffect, useRef, useState, type PointerEvent } from 'react'
import { sound } from '../lib/sound'

const SEAM = 13 // tear line, as % of pack height

// One jagged edge shared by both halves, so they fit together until torn.
const EDGE = Array.from({ length: 41 }, (_, i) => {
  const y = SEAM + Math.sin(i * 2.3) * 0.35 + (i % 2 ? 0.45 : -0.45)
  return `${(i / 40) * 100}% ${y.toFixed(2)}%`
})
const TOP_CLIP = `polygon(0% 0%, 100% 0%, ${[...EDGE].reverse().join(', ')})`
const BODY_CLIP = `polygon(${EDGE.join(', ')}, 100% 100%, 0% 100%)`

function Wrapper({ clip }: { clip: string }) {
  return (
    <div className="pack-half" style={{ clipPath: clip }}>
      <div className="pack-foil">
        <div className="pack-crimp" />
        <div className="pack-face display">
          <span className="pack-sub">Series One</span>
          <span className="pack-title">Fourth<br /><i>&amp;</i> Foil</span>
          <span className="pack-sub">5 football cards</span>
        </div>
        <div className="pack-crimp" />
        <div className="pack-shine" />
      </div>
    </div>
  )
}

/** Sealed pack. Drag across the top to tear it, or tap / press Enter to have it torn for you. */
export function FoilPack({ color, onOpened }: { color: string; onOpened: () => void }) {
  const reduced = useReducedMotion()
  const root = useRef<HTMLButtonElement>(null)
  const drag = useRef<{ x: number; from: number; moved: boolean } | null>(null)
  const dragged = useRef(false)
  const done = useRef(false)
  const lastRip = useRef(0)
  const [tearing, setTearing] = useState(false)

  const tear = useMotionValue(0)
  const shakeX = useMotionValue(0)
  const shakeR = useMotionValue(0)
  const stripRotate = useTransform(tear, [0, 1], [0, 13])
  const stripY = useTransform(tear, [0, 1], [0, -10])
  const seamWidth = useTransform(tear, (t) => `${t * 100}%`)
  const seamGlow = useTransform(tear, [0, 0.04], [0, 1])
  const beam = useTransform(tear, [0, 0.25, 1], [0, 0.35, 1])
  // The light starts white and only gives away the best card's rarity late in the tear.
  const light = useTransform(tear, [0, 0.45, 0.85], ['#ffffff', '#ffffff', color])

  useMotionValueEvent(tear, 'change', (t) => {
    if (done.current) return
    if (!reduced) {
      shakeX.set((Math.random() - 0.5) * t * 9)
      shakeR.set((Math.random() - 0.5) * t * 3)
    }
    if (t - lastRip.current > 0.045) {
      lastRip.current = t
      sound.rip(t)
    }
    if (t >= 0.995) {
      done.current = true
      onOpened()
    }
  })

  useEffect(() => () => tear.stop(), [tear])

  const autoTear = () => {
    if (done.current) return
    setTearing(true)
    animate(tear, 1, { duration: reduced ? 0.25 : 1.5 * (1 - tear.get()) + 0.1, ease: [0.5, 0, 0.8, 0.6] })
  }

  const down = (e: PointerEvent) => {
    if (e.button !== 0 || done.current) return
    e.currentTarget.setPointerCapture(e.pointerId)
    tear.stop()
    dragged.current = false
    drag.current = { x: e.clientX, from: tear.get(), moved: false }
  }
  const move = (e: PointerEvent) => {
    const d = drag.current
    if (!d || !root.current) return
    const dx = e.clientX - d.x
    if (!d.moved && Math.abs(dx) < 6) return
    d.moved = true
    dragged.current = true
    setTearing(true)
    const next = d.from + dx / (root.current.offsetWidth * 0.95)
    tear.set(Math.min(1, Math.max(0, next)))
  }
  const up = () => {
    const d = drag.current
    drag.current = null
    if (!d?.moved || done.current) return
    if (tear.get() > 0.6) autoTear()
    else {
      setTearing(false)
      lastRip.current = 0
      animate(tear, 0, { type: 'spring', stiffness: 260, damping: 24 })
    }
  }

  return (
    <motion.button
      ref={root}
      type="button"
      className="pack"
      aria-label="Tear open the pack"
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={up}
      onPointerCancel={up}
      onClick={() => {
        if (dragged.current) dragged.current = false // a drag ends with a click too
        else autoTear()
      }}
      initial={{ y: reduced ? 0 : 60, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      exit={reduced ? { opacity: 0, transition: { duration: 0.1 } } : { scale: 1.25, opacity: 0, transition: { duration: 0.22 } }}
      transition={reduced ? { duration: 0.15 } : { type: 'spring', stiffness: 160, damping: 18 }}
    >
      <div className={tearing ? '' : 'pack-float'}>
        <motion.div className="pack-shake" style={{ x: shakeX, rotate: shakeR }}>
          <motion.div className="pack-beam" style={{ opacity: beam, color: light }} />
          <Wrapper clip={BODY_CLIP} />
          <motion.div className="pack-seam" style={{ top: `${SEAM}%`, width: seamWidth, opacity: seamGlow, color: light }} />
          <motion.div className="pack-strip" style={{ rotate: stripRotate, y: stripY, transformOrigin: `100% ${SEAM}%` }}>
            <Wrapper clip={TOP_CLIP} />
          </motion.div>
        </motion.div>
      </div>
    </motion.button>
  )
}
