import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react'
import {
  isBigPull, RARITIES, RARITY_INFO, rarityRank, type Card, type Rarity,
} from '../data/cards'
import { openPack } from '../game/openPack'
import { sound } from '../lib/sound'
import type { Collection } from '../lib/storage'
import { FoilPack } from './FoilPack'
import { Particles, type ParticlesHandle } from './Particles'
import { CardBack, PlayerCard, Tilt } from './PlayerCard'
import { Walkout } from './Walkout'

type Phase = 'sealed' | 'reveal' | 'summary'
interface Pull { card: Card; isNew: boolean }
interface Props {
  owned: Collection
  onPull: (cards: Card[]) => void
  onViewCollection: () => void
}

const colorOf = (card: Card) => RARITY_INFO[card.rarity].color
const CONFETTI: Record<Rarity, number> = { common: 0, uncommon: 18, rare: 50, epic: 130, legendary: 260 }

export function PackOpener({ owned, onPull, onViewCollection }: Props) {
  const reduced = useReducedMotion()
  const [testRarity, setTestRarity] = useState<Rarity>()
  const [pack, setPack] = useState(() => ({ id: 0, cards: openPack() }))
  const [phase, setPhase] = useState<Phase>('sealed')
  const [pulls, setPulls] = useState<Pull[]>([])
  const [shown, setShown] = useState(0)
  const [walkout, setWalkout] = useState(false)
  const particles = useRef<ParticlesHandle>(null)
  const stage = useRef<HTMLDivElement>(null)
  const lockedUntil = useRef(0)
  const best = pack.cards[pack.cards.length - 1]

  const burst = useCallback((colors: string[], count: number, speed: number) => {
    const box = stage.current?.getBoundingClientRect()
    if (reduced || !box || !count) return
    particles.current?.burst(box.left + box.width / 2, box.top + box.height * 0.42, colors, count, speed)
  }, [reduced])

  const newPack = (guaranteed?: Rarity) => {
    setPack((p) => ({ id: p.id + 1, cards: openPack(Math.random, guaranteed) }))
    setPhase('sealed')
    setShown(0)
    setWalkout(false)
  }

  const opened = () => {
    const seen = new Set(Object.keys(owned))
    setPulls(pack.cards.map((card) => {
      const isNew = !seen.has(card.id)
      seen.add(card.id)
      return { card, isNew }
    }))
    // Saved the moment it tears, so leaving mid-reveal never loses cards. Test packs aren't kept.
    if (!testRarity) onPull(pack.cards)
    sound.burst()
    burst(['#ffd23f', '#fff6cf', colorOf(best)], 170, 1100)
    lockedUntil.current = performance.now() + 700
    setPhase('reveal')
  }

  const finishWalkout = useCallback(() => {
    lockedUntil.current = performance.now() + 600
    setWalkout(false)
    setShown((n) => n + 1)
  }, [])

  const advance = () => {
    if (walkout || performance.now() < lockedUntil.current) return
    if (shown === pulls.length) {
      setPhase('summary')
      return
    }
    const next = pulls[shown].card
    if (isBigPull(next.rarity) && !reduced) {
      setWalkout(true)
      return
    }
    lockedUntil.current = performance.now() + (reduced ? 100 : 420)
    setShown(shown + 1)
  }

  // Effects for whichever card has just turned over.
  useEffect(() => {
    if (phase !== 'reveal' || shown === 0) return
    const { card } = pulls[shown - 1]
    sound.flip()
    const t = setTimeout(() => {
      sound.reveal(card.rarity)
      burst([colorOf(card), '#ffffff'], CONFETTI[card.rarity], 500 + rarityRank(card.rarity) * 180)
    }, reduced ? 0 : 260)
    return () => clearTimeout(t)
  }, [phase, shown, pulls, burst, reduced])

  const current = shown > 0 ? pulls[shown - 1] : undefined
  const next = pulls[shown]
  const stageColor = phase === 'sealed' ? '#ffd23f' : phase === 'summary' ? colorOf(best) : current ? colorOf(current.card) : '#ffffff'

  return (
    <section className="stage" style={{ '--stage': stageColor } as CSSProperties}>
      <div className="stage-lights" aria-hidden="true" />
      <div className="stage-field" aria-hidden="true" />
      <Particles ref={particles} />
      {phase === 'reveal' && !reduced && <div key={pack.id} className="flash" aria-hidden="true" />}

      <p className="sr-only" aria-live="polite">
        {phase === 'reveal' && current && !walkout &&
          `${RARITY_INFO[current.card.rarity].label}: ${current.card.player.first} ${current.card.player.last}, ${current.card.player.position}, ${current.card.overall} overall`}
      </p>

      <div ref={stage} className="stage-content">
        {phase === 'sealed' && (
          <>
            <AnimatePresence mode="wait">
              <FoilPack key={pack.id} color={colorOf(best)} onOpened={opened} />
            </AnimatePresence>
            <p className="text-lg font-semibold">Drag across the top to tear, or tap the pack</p>
            <dl className="odds" aria-label="Chance per card">
              {RARITIES.map((r) => (
                <div key={r} style={{ '--rarity': RARITY_INFO[r].color } as CSSProperties}>
                  <dt>{RARITY_INFO[r].label}</dt>
                  <dd className="display">{Math.round(RARITY_INFO[r].odds * 100)}%</dd>
                </div>
              ))}
            </dl>
          </>
        )}

        {phase === 'reveal' && (
          <>
            <div className="deck" onClick={advance}>
              {pulls.slice(shown).map(({ card }, i, rest) => (
                <motion.div
                  key={`back-${pulls.length - rest.length + i}`}
                  className="deck-card"
                  style={{ zIndex: 5 - i }}
                  initial={reduced ? false : { scale: 0.4, y: 60, rotate: (i - 2) * 26, opacity: 0 }}
                  animate={{ scale: 1 - i * 0.03, y: i * 9, rotate: i % 2 ? 2 : -1.5, opacity: 1 }}
                  transition={{ type: 'spring', stiffness: 190, damping: 17, delay: shown === 0 ? i * 0.05 : 0 }}
                >
                  <CardBack glow={i === 0 && rarityRank(card.rarity) >= 2 ? colorOf(card) : undefined} />
                </motion.div>
              ))}
              <AnimatePresence>
                {current && !walkout && (
                  <motion.div
                    key={shown}
                    className="flip"
                    style={{ zIndex: 10 + shown }}
                    initial={reduced ? { opacity: 0 } : { rotateY: 180, scale: 0.94 }}
                    animate={reduced ? { opacity: 1 } : { rotateY: 0, scale: [0.94, 1.12, 1] }}
                    exit={reduced ? { opacity: 0 } : { y: '75%', scale: 0.2, opacity: 0 }}
                    transition={{ duration: reduced ? 0.15 : 0.55, ease: [0.3, 0.1, 0.2, 1] }}
                  >
                    <div className="flip-front">
                      <Tilt><PlayerCard card={current.card} /></Tilt>
                      {current.isNew && <span className="tag display">New</span>}
                    </div>
                    <div className="flip-back"><CardBack glow={colorOf(current.card)} /></div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            <ol className="tray" aria-label="Cards revealed so far">
              {pulls.map(({ card }, i) => (
                <li key={i}>
                  {i < shown - 1 && (
                    <motion.div initial={reduced ? false : { scale: 0.3, opacity: 0 }} animate={{ scale: 1, opacity: 1 }}>
                      <PlayerCard card={card} />
                    </motion.div>
                  )}
                </li>
              ))}
            </ol>

            <div className="flex items-center gap-3">
              <button type="button" autoFocus className="btn" onClick={advance}>
                {shown === pulls.length ? 'See all cards' : shown === 0 ? 'Flip first card' : next && isBigPull(next.card.rarity) ? 'Something big…' : 'Flip next card'}
              </button>
              {shown < pulls.length && (
                <button type="button" className="btn-quiet" onClick={() => { setWalkout(false); setPhase('summary') }}>
                  Skip
                </button>
              )}
            </div>
          </>
        )}

        {phase === 'summary' && (
          <>
            <h2 className="display text-4xl sm:text-5xl">Your pack</h2>
            <ul className="summary">
              {pulls.map(({ card, isNew }, i) => (
                <motion.li
                  key={i}
                  initial={reduced ? false : { y: 40, opacity: 0 }}
                  animate={{ y: 0, opacity: 1 }}
                  transition={{ delay: reduced ? 0 : i * 0.06, type: 'spring', stiffness: 200, damping: 20 }}
                >
                  <Tilt><PlayerCard card={card} /></Tilt>
                  <span className={isNew ? 'text-flag' : 'text-chalk/65'}>
                    {isNew ? 'New card' : testRarity ? 'Already owned' : `You have ${owned[card.id] ?? 1}`}
                  </span>
                </motion.li>
              ))}
            </ul>
            <div className="flex flex-wrap items-center justify-center gap-3">
              <button type="button" autoFocus className="btn" onClick={() => newPack(testRarity)}>Open another</button>
              <button type="button" className="btn-quiet" onClick={onViewCollection}>View collection</button>
            </div>
          </>
        )}
      </div>

      <AnimatePresence>
        {walkout && next && <Walkout key={shown} card={next.card} onDone={finishWalkout} />}
      </AnimatePresence>

      {import.meta.env.DEV && phase === 'sealed' && (
        <label className="dev-tools">
          Test pull (not saved){' '}
          <select
            value={testRarity ?? ''}
            onChange={(e) => {
              const r = (e.target.value || undefined) as Rarity | undefined
              setTestRarity(r)
              newPack(r)
            }}
          >
            <option value="">Off: real odds</option>
            {RARITIES.slice(2).map((r) => <option key={r} value={r}>{RARITY_INFO[r].label}</option>)}
          </select>
        </label>
      )}
    </section>
  )
}
