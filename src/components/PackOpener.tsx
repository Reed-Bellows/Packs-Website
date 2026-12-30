import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react'
import { createPortal } from 'react-dom'
import {
  isBigPull, RARITIES, RARITY_INFO, rarityRank, type Card, type Rarity,
} from '../data/cards'
import { openPack } from '../game/openPack'
import { sound } from '../lib/sound'
import { PACK_PRICE, spares, type Save } from '../game/economy'
import { SET_ANIMATIONS } from '../sets'
import { Coins } from './Coins'
import { FoilPack } from './FoilPack'
import { Particles, type ParticlesHandle } from './Particles'
import { CardBack, PlayerCard, Tilt } from './PlayerCard'

interface Pull { card: Card; isNew: boolean }
interface Props {
  save: Save
  /** Pays for the pack and saves its cards. False if there weren't enough coins. */
  onBuy: (cards: Card[]) => boolean
  onSellAll: () => void
  dailyReady: boolean
  onOpenDaily: () => void
  onViewCollection: () => void
}

const colorOf = (card: Card) => RARITY_INFO[card.rarity].color
const describe = ({ player, overall, rarity }: Card) =>
  `${RARITY_INFO[rarity].label}: ${player.first} ${player.last}, ${player.position}, ${overall} overall`
const CONFETTI: Record<Rarity, number> = { common: 0, uncommon: 18, rare: 50, epic: 130, legendary: 260 }
const POP_MS = 700

export function PackOpener({ save, onBuy, onSellAll, dailyReady, onOpenDaily, onViewCollection }: Props) {
  const { owned, coins } = save
  const reduced = useReducedMotion()
  const [testRarity, setTestRarity] = useState<Rarity>()
  const [pack, setPack] = useState(() => ({ id: 0, cards: openPack() }))
  const [pulls, setPulls] = useState<Pull[]>([]) // empty while the pack is sealed
  const [flipped, setFlipped] = useState<number[]>([]) // slots, in the order they were turned over
  const [big, setBig] = useState<number | null>(null) // slot playing its big-pull animation
  const [flippingAll, setFlippingAll] = useState(false)
  const [hints, setHints] = useState(false)
  const [showOdds, setShowOdds] = useState(false)

  const particles = useRef<ParticlesHandle>(null)
  const stage = useRef<HTMLDivElement>(null)
  const slots = useRef<(HTMLLIElement | null)[]>([])
  const timers = useRef<number[]>([])
  const done = useRef(new Set<number>())
  const settledAt = useRef(0)

  const later = useCallback((fn: () => void, ms: number) => {
    timers.current.push(window.setTimeout(fn, ms))
  }, [])
  const clearTimers = () => {
    timers.current.forEach(clearTimeout)
    timers.current = []
  }
  useEffect(() => clearTimers, [])

  const burst = useCallback((from: HTMLElement | null, colors: string[], count: number, speed: number) => {
    if (reduced || !from || !count) return
    const box = from.getBoundingClientRect()
    particles.current?.burst(box.left + box.width / 2, box.top + box.height * 0.45, colors, count, speed)
  }, [reduced])

  const newPack = (guaranteed?: Rarity) => {
    clearTimers()
    done.current.clear()
    setPack((p) => ({ id: p.id + 1, cards: openPack(Math.random, guaranteed) }))
    setPulls([])
    setFlipped([])
    setBig(null)
    setFlippingAll(false)
    setHints(false)
  }

  const opened = () => {
    // Paid for and saved the moment it tears, so leaving mid-reveal never loses cards.
    // Test packs are free and aren't kept.
    if (!testRarity && !onBuy(pack.cards)) {
      newPack()
      return
    }
    const seen = new Set(Object.keys(owned))
    setPulls(pack.cards.map((card) => {
      const isNew = !seen.has(card.id)
      seen.add(card.id)
      return { card, isNew }
    }))
    sound.burst()
    burst(stage.current, ['#ffd23f', '#fff6cf', '#ffffff'], 170, 1100)
    settledAt.current = performance.now() + (reduced ? 0 : POP_MS)
  }

  const reveal = useCallback((slot: number) => {
    if (done.current.has(slot)) return
    done.current.add(slot)
    setFlipped((f) => [...f, slot])
    sound.flip()
    const { card } = pulls[slot]
    later(() => {
      sound.reveal(card.rarity)
      burst(slots.current[slot], [colorOf(card), '#ffffff'], CONFETTI[card.rarity], 500 + rarityRank(card.rarity) * 180)
    }, reduced ? 0 : 260)
  }, [pulls, later, burst, reduced])

  const flip = (slot: number) => {
    if (done.current.has(slot) || big !== null || flippingAll || performance.now() < settledAt.current) return
    if (isBigPull(pulls[slot].card.rarity) && !reduced) setBig(slot)
    else reveal(slot)
  }

  const flipAll = () => {
    if (big !== null || flippingAll) return
    setFlippingAll(true)
    pulls.map((_, i) => i).filter((i) => !done.current.has(i))
      .forEach((slot, i) => later(() => reveal(slot), reduced ? 0 : i * 120))
  }

  const isOpen = pulls.length > 0
  const locked = !testRarity && coins < PACK_PRICE
  const extra = spares(owned)
  const sellButton = extra.count > 0 && (
    <button type="button" className="btn-small" onClick={() => { onSellAll(); sound.coins() }}>
      Sell {extra.count} {extra.count === 1 ? 'duplicate' : 'duplicates'} <Coins amount={extra.value} />
    </button>
  )
  const latest = flipped.length ? pulls[flipped[flipped.length - 1]].card : undefined
  const bigCard = big === null ? undefined : pulls[big].card
  const bigTarget = big === null ? null : slots.current[big]
  const BigPull = bigCard && isBigPull(bigCard.rarity) ? SET_ANIMATIONS[bigCard.set][bigCard.rarity] : undefined
  const charge = bigCard?.rarity !== 'epic' ? undefined : big !== null && flipped.includes(big) ? 'released' : 'building'
  const allFlipped = isOpen && flipped.length === pulls.length

  return (
    <section className="stage" style={{ '--stage': latest ? colorOf(latest) : '#ffd23f' } as CSSProperties}>
      <div className="stage-lights" aria-hidden="true" />
      <div className="stage-field" aria-hidden="true" />
      <Particles ref={particles} />
      {isOpen && !reduced && <div key={pack.id} className="flash" aria-hidden="true" />}

      <p className="sr-only" aria-live="polite">{latest && describe(latest)}</p>

      <div ref={stage} className="stage-content">
        {!isOpen && (
          <>
            <AnimatePresence mode="wait">
              <FoilPack key={pack.id} locked={locked} onOpened={opened} />
            </AnimatePresence>
            {locked ? (
              <div className="pack-hint">
                <p className="text-lg font-semibold">You need {PACK_PRICE - coins} more coins for a pack</p>
                {sellButton || (!dailyReady && <p>Your next daily reward unlocks at midnight</p>)}
              </div>
            ) : (
              <div className="pack-hint">
                <p className="text-lg font-semibold">Drag across the top to tear, or tap the pack</p>
                <p className="flex items-center gap-2">{testRarity ? 'Test pack: free' : <><Coins amount={PACK_PRICE} /> per pack</>}</p>
              </div>
            )}
            <div className="odds-area">
              <div className="flex gap-3">
                <button type="button" className="btn-small" aria-expanded={showOdds} aria-controls="pack-odds" onClick={() => setShowOdds(!showOdds)}>
                  {showOdds ? 'Hide odds' : 'Show odds'}
                </button>
                <button type="button" className="btn-small" data-ready={dailyReady || undefined} onClick={onOpenDaily}>
                  {dailyReady ? 'Claim daily reward' : 'Daily reward'}
                </button>
              </div>
              <dl id="pack-odds" className="odds" hidden={!showOdds} aria-label="Chance per card">
                {RARITIES.map((r) => (
                  <div key={r} style={{ '--rarity': RARITY_INFO[r].color } as CSSProperties}>
                    <dt>{RARITY_INFO[r].label}</dt>
                    <dd className="display">{Math.round(RARITY_INFO[r].odds * 100)}%</dd>
                  </div>
                ))}
              </dl>
            </div>
          </>
        )}

        {isOpen && (
          <>
            {/* Outlines stay off until the pointer moves after landing, so the pop itself gives nothing away. */}
            <ul
              className="row"
              data-hints={hints || undefined}
              data-charge={charge}
              onPointerMove={() => !hints && performance.now() > settledAt.current && setHints(true)}
            >
              {pulls.map(({ card, isNew }, i) => {
                const up = flipped.includes(i)
                return (
                  <motion.li
                    key={i}
                    ref={(el) => { slots.current[i] = el }}
                    data-big={big === i || undefined}
                    style={{
                      '--rarity': colorOf(card),
                      '--push': big === null ? '0px' : `${Math.sign(i - big) * (34 - 6 * Math.abs(i - big))}px`,
                      '--turn': big === null ? '0deg' : `${Math.sign(i - big) * 4}deg`,
                    } as CSSProperties}
                    initial={reduced ? { opacity: 0 } : { x: `${(2 - i) * 108}%`, y: 50, scale: 0.45, rotate: (i - 2) * 14, opacity: 0 }}
                    animate={{ x: '0%', y: 0, scale: 1, rotate: 0, opacity: 1 }}
                    transition={reduced ? { duration: 0.15 } : { type: 'spring', stiffness: 170, damping: 16, opacity: { duration: 0.12 } }}
                  >
                    <button type="button" className="slot" aria-label={up ? describe(card) : `Flip card ${i + 1} of ${pulls.length}`} onClick={() => flip(i)}>
                      <motion.div
                        className="flip"
                        initial={false}
                        animate={{ rotateY: up ? 0 : 180, scale: up && !reduced ? [1, 1.12, 1] : 1 }}
                        transition={{ duration: reduced ? 0 : 0.55, ease: [0.3, 0.1, 0.2, 1] }}
                      >
                        <div className="flip-front">{up && <Tilt><PlayerCard card={card} /></Tilt>}</div>
                        <div className="flip-back"><CardBack /></div>
                      </motion.div>
                    </button>
                    {up && card.rarity === 'legendary' && (
                      <span className="embers" aria-hidden="true">{Array.from({ length: 10 }, (_, n) => <i key={n} />)}</span>
                    )}
                    <span className={`slot-note ${isNew ? 'text-flag' : 'text-chalk/75'}`}>
                      {up && (isNew ? 'New' : testRarity ? 'Owned' : `Own ${owned[card.id] ?? 1}`)}
                    </span>
                  </motion.li>
                )
              })}
            </ul>

            <div className="flex flex-wrap items-center justify-center gap-3">
              {allFlipped ? (
                <>
                  <button key="again" type="button" autoFocus className="btn" onClick={() => newPack(testRarity)}>Open another</button>
                  {!testRarity && sellButton}
                  <button type="button" className="btn-quiet" onClick={onViewCollection}>View collection</button>
                </>
              ) : (
                <button key="all" type="button" autoFocus className="btn" onClick={flipAll}>Flip all</button>
              )}
            </div>
          </>
        )}
      </div>

      {/* Drawn on the body so it also covers the site header. */}
      {BigPull && big !== null && bigTarget && createPortal(
        <BigPull
          key={`${pack.id}-${big}`}
          card={pulls[big].card}
          target={bigTarget}
          onFlip={() => reveal(big)}
          onDone={() => setBig(null)}
        />,
        document.body,
      )}

      {import.meta.env.DEV && !isOpen && (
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
