import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react'
import { createPortal } from 'react-dom'
import {
  RARITIES, RARITY_INFO, rarityRank, type Card, type Rarity,
} from '../data/cards'
import { isReached, MILESTONES } from '../data/milestones'
import { PACK_IDS, PACKS, type PackId } from '../data/packs'
import type { Collection } from '../game/economy'
import { SET_IDS, SETS } from '../data/sets'
import { openPack, type Guarantee } from '../game/openPack'
import { sound } from '../lib/sound'
import { freePackIn, spares, type Save } from '../game/economy'
import { animationFor } from '../sets'
import { Coins } from './Coins'
import { FoilPack } from './FoilPack'
import { Particles, type ParticlesHandle } from './Particles'
import { CardBack, PlayerCard, Tilt } from './PlayerCard'
import { CardViewer } from './CardViewer'

interface Pull { card: Card; isNew: boolean }
interface Props {
  save: Save
  /** Pays for the pack and saves its cards. False if it couldn't be had. */
  onBuy: (pack: PackId, cards: Card[]) => boolean
  onSellAll: () => void
  dailyReady: boolean
  onOpenDaily: () => void
  /** Only offered in development. */
  onAddTestCoins: () => void
  /** Only offered in development. */
  onEmptyWallet: () => void
  /** Only offered in development. */
  onResetFreePack: () => void
  onViewCollection: () => void
}

const colorOf = (card: Card) => RARITY_INFO[card.rarity].color
const describe = ({ player, overall, rarity }: Card) =>
  `${RARITY_INFO[rarity].label}: ${player.first} ${player.last}, ${player.position}, ${overall} overall`
const CONFETTI: Record<Rarity, number> = { common: 0, uncommon: 18, rare: 50, epic: 130, legendary: 260, boss: 400 }
const POP_MS = 700

/** Development only: cards you can force into a pack to preview their animation. */
const TEST_PULLS: { label: string; pull: Guarantee; pack?: PackId }[] = SET_IDS.flatMap((set) =>
  (['epic', 'legendary', 'boss'] as const).map((rarity) => ({
    label: `${SETS[set].name}: ${RARITY_INFO[rarity].label}`,
    pull: { rarity, set },
    pack: rarity === 'boss' ? 'high-stakes' as const : undefined, // Bosses only come in High Stakes packs
  })),
)

const clock = (ms: number) => {
  const s = Math.ceil(ms / 1000)
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}

/** The current time, ticking every second, for the free pack countdown. */
function useNow() {
  const [now, setNow] = useState(Date.now)
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(timer)
  }, [])
  return now
}

export function PackOpener({ save, onBuy, onSellAll, dailyReady, onOpenDaily, onAddTestCoins, onEmptyWallet, onResetFreePack, onViewCollection }: Props) {
  const { owned, coins } = save
  const reduced = useReducedMotion()
  const [testPull, setTestPull] = useState<Guarantee>()
  const [pack, setPack] = useState(() => ({ id: 0, type: 'basic' as PackId, cards: openPack(PACKS.basic) }))
  const kind = PACKS[pack.type]
  const [pulls, setPulls] = useState<Pull[]>([]) // empty while the pack is sealed
  const [flipped, setFlipped] = useState<number[]>([]) // slots, in the order they were turned over
  const [big, setBig] = useState<number | null>(null) // slot playing its big-pull animation
  const [flippingAll, setFlippingAll] = useState(false)
  const [viewing, setViewing] = useState<Card | null>(null)
  const [hints, setHints] = useState(false)
  const [showOdds, setShowOdds] = useState(false)

  const particles = useRef<ParticlesHandle>(null)
  const stage = useRef<HTMLDivElement>(null)
  const slots = useRef<(HTMLLIElement | null)[]>([])
  const timers = useRef<number[]>([])
  const done = useRef(new Set<number>())
  const settledAt = useRef(0)
  const ownedBefore = useRef<Collection>({}) // the collection before the open pack, to spot milestones it reached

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

  const newPack = (guaranteed?: Guarantee, type = pack.type) => {
    clearTimers()
    done.current.clear()
    setPack((p) => ({ id: p.id + 1, type, cards: openPack(PACKS[type], Math.random, guaranteed) }))
    setPulls([])
    setFlipped([])
    setBig(null)
    setFlippingAll(false)
    setHints(false)
  }

  const opened = () => {
    // Paid for and saved the moment it tears, so leaving mid-reveal never loses cards.
    // Test packs are free and aren't kept.
    ownedBefore.current = owned
    if (!testPull && !onBuy(pack.type, pack.cards)) {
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
    // A card that's already face up opens full screen.
    if (done.current.has(slot)) {
      if (big === null && (!flippingAll || done.current.size === pulls.length)) setViewing(pulls[slot].card)
      return
    }
    if (big !== null || flippingAll || performance.now() < settledAt.current) return
    if (animationFor(pulls[slot].card) && !reduced) setBig(slot)
    else reveal(slot)
  }

  const flipAll = () => {
    if (big !== null || flippingAll) return
    setFlippingAll(true)
    pulls.map((_, i) => i).filter((i) => !done.current.has(i))
      .forEach((slot, i) => later(() => reveal(slot), reduced ? 0 : i * 120))
  }

  const isOpen = pulls.length > 0
  const freeIn = freePackIn(save, useNow())
  const freeHs = save.freeHighStakes
  const free = !testPull && (pack.type === 'basic' ? freeIn === 0 : freeHs > 0)
  const locked = !testPull && coins < kind.price && !free
  const freeNote = freeIn === 0
    ? <p>A free basic pack is ready</p>
    : <p>Next free basic pack in <b className="tabular-nums">{clock(freeIn)}</b></p>
  const extra = spares(owned)
  const sellButton = extra.count > 0 && (
    <button type="button" className="btn-small" onClick={() => { onSellAll(); sound.coins() }}>
      Sell {extra.count} {extra.count === 1 ? 'duplicate' : 'duplicates'} <Coins amount={extra.value} />
    </button>
  )
  const latest = flipped.length ? pulls[flipped[flipped.length - 1]].card : undefined
  const bigCard = big === null ? undefined : pulls[big].card
  const bigTarget = big === null ? null : slots.current[big]?.querySelector<HTMLElement>('.slot') // the card, without its caption
  const BigPull = bigCard && animationFor(bigCard)
  const charge = bigCard?.rarity !== 'epic' ? undefined : big !== null && flipped.includes(big) ? 'released' : 'building'
  const allFlipped = isOpen && flipped.length === pulls.length
  // Shown once every card is face up, so it never gives away what's still hidden.
  const reached = allFlipped && !testPull
    ? MILESTONES.filter((m) => !save.claimed.includes(m.id) && isReached(m, owned) && !isReached(m, ownedBefore.current))
    : []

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
            <div className="pack-picker" role="group" aria-label="Choose a pack">
              {PACK_IDS.map((id) => (
                <button
                  key={id}
                  type="button"
                  data-kind={id}
                  aria-pressed={pack.type === id}
                  onClick={() => { if (pack.type !== id) newPack(testPull, id) }}
                >
                  {PACKS[id].name}{' '}
                  {testPull || (id === 'basic' ? freeIn > 0 : freeHs === 0) ? <Coins amount={PACKS[id].price} />
                    : <span className="free-tag">Free{id === 'high-stakes' && freeHs > 1 ? ` ×${freeHs}` : ''}</span>}
                </button>
              ))}
            </div>
            <AnimatePresence mode="wait">
              <FoilPack key={pack.id} pack={kind} locked={locked} free={free} onOpened={opened} />
            </AnimatePresence>
            {locked ? (
              <div className="pack-hint">
                <p className="text-lg font-semibold">You need {kind.price - coins} more coins for {pack.type === 'basic' ? 'a pack' : `a ${kind.name} pack`}</p>
                {freeNote}
                {sellButton || (!dailyReady && <p>Your next daily reward unlocks at midnight</p>)}
              </div>
            ) : (
              <div className="pack-hint">
                <p className="text-lg font-semibold">Drag across the top to tear, or tap the pack</p>
                <p className="flex items-center gap-2">
                  {testPull ? 'Test pack: free'
                    : !free ? <><Coins amount={kind.price} /> per pack, {kind.size} cards</>
                    : pack.type === 'basic' ? 'Free pack! Another one unlocks every 5 minutes'
                    : `Free from a milestone${freeHs > 1 ? `: ${freeHs} left` : ''}`}
                </p>
                {!testPull && !free && freeNote}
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
                {RARITIES.filter((r) => kind.odds[r] > 0).map((r) => (
                  <div key={r} style={{ '--rarity': RARITY_INFO[r].color } as CSSProperties}>
                    <dt>{RARITY_INFO[r].label}</dt>
                    <dd className="display">{Math.round(kind.odds[r] * 100)}%</dd>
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
              data-effect={charge && bigCard?.set}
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
                    <button type="button" className="slot" aria-label={up ? `${describe(card)}. Open full screen` : `Flip card ${i + 1} of ${pulls.length}`} onClick={() => flip(i)}>
                      <motion.div
                        className="flip"
                        initial={false}
                        animate={{ rotateY: up ? 0 : 180, scale: up && !reduced ? [1, 1.12, 1] : 1 }}
                        transition={{ duration: reduced ? 0 : 0.55, ease: [0.3, 0.1, 0.2, 1] }}
                      >
                        <div className="flip-front">{up && <Tilt><PlayerCard card={card} /></Tilt>}</div>
                        <div className="flip-back"><CardBack set={card.set} /></div>
                      </motion.div>
                    </button>
                    {up && (card.rarity === 'legendary' || card.rarity === 'boss') && (
                      <span className="embers" data-set={card.set} data-rarity={card.rarity} aria-hidden="true">{Array.from({ length: 10 }, (_, n) => <i key={n} />)}</span>
                    )}
                    <span className={`slot-note ${isNew ? 'text-flag' : 'text-chalk/75'}`}>
                      {up && (isNew ? 'New' : testPull ? 'Owned' : `Own ${owned[card.id] ?? 1}`)}
                    </span>
                  </motion.li>
                )
              })}
            </ul>

            {reached.length > 0 && (
              <div className="milestone-banner" role="status">
                <p>
                  <b className="display">Milestone reached</b>{' '}
                  {reached.map((m) => m.name).join(', ')}
                </p>
                <button type="button" className="btn-small" data-ready onClick={onViewCollection}>Claim in Collection</button>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-center gap-3">
              {allFlipped ? (
                <>
                  <button key="again" type="button" autoFocus className="btn" onClick={() => newPack(testPull)}>Open another</button>
                  {!testPull && sellButton}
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
        <div className="dev-tools">
          <button type="button" onClick={onAddTestCoins}>+1,000 coins</button>
          <button type="button" onClick={onEmptyWallet}>Empty wallet</button>
          <button type="button" onClick={onResetFreePack}>Free pack now</button>
          <label>
          Test pull (not saved){' '}
          <select
            value={TEST_PULLS.findIndex((t) => t.pull === testPull)}
            onChange={(e) => {
              const test = TEST_PULLS[Number(e.target.value)]
              setTestPull(test?.pull)
              newPack(test?.pull, test?.pack ?? pack.type)
            }}
          >
            <option value={-1}>Off: real odds</option>
            {TEST_PULLS.map(({ label }, i) => <option key={label} value={i}>{label}</option>)}
          </select>
          </label>
        </div>
      )}
      {viewing && <CardViewer card={viewing} onClose={() => setViewing(null)} />}
    </section>
  )
}
