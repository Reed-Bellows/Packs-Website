import { useReducedMotion } from 'motion/react'
import { useState, type CSSProperties } from 'react'
import { CARDS, RARITIES, RARITY_INFO, type Card } from '../data/cards'
import { SET_IDS, SETS } from '../data/sets'
import { SELL_VALUE, spares, type Save } from '../game/economy'
import { sound } from '../lib/sound'
import { CardViewer } from './CardViewer'
import { Coins } from './Coins'
import { Milestones } from './Milestones'
import { PlayerCard, Tilt } from './PlayerCard'

interface Props {
  save: Save
  onSell: (card: Card) => void
  onSellAll: () => void
  onClaim: (id: string) => void
  onClaimAll: () => void
  onOpenPacks: () => void
}

export function CollectionView({ save, onSell, onSellAll, onClaim, onClaimAll, onOpenPacks }: Props) {
  const { owned } = save
  const reduced = useReducedMotion()
  const extra = spares(owned)
  const found = CARDS.filter((c) => owned[c.id]).length
  const [viewing, setViewing] = useState<Card | null>(null)

  return (
    <section className="mx-auto w-full max-w-6xl px-4 pt-6 pb-20 sm:px-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="display text-5xl">Your cards</h2>
          <p className="text-chalk/75">{found} of {CARDS.length} cards collected</p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          {extra.count > 0 && (
            <button type="button" className="btn-small" onClick={() => { onSellAll(); sound.coins() }}>
              Sell {extra.count} {extra.count === 1 ? 'duplicate' : 'duplicates'} <Coins amount={extra.value} />
            </button>
          )}
          <button type="button" className="btn" onClick={onOpenPacks}>Open packs</button>
        </div>
      </div>
      <progress className="progress" value={found} max={CARDS.length} aria-label="Collection progress" />

      <Milestones save={save} onClaim={onClaim} onClaimAll={onClaimAll} />

      <nav className="set-nav" aria-label="Card sets">
        {SET_IDS.map((set) => {
          const inSet = CARDS.filter((c) => c.set === set)
          return (
            <button
              key={set}
              type="button"
              className="btn-small"
              onClick={() => document.getElementById(`set-${set}`)?.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth' })}
            >
              {SETS[set].name} <span className="text-chalk/75">{inSet.filter((c) => owned[c.id]).length}/{inSet.length}</span>
            </button>
          )
        })}
      </nav>

      {SET_IDS.map((set) => {
        const inSet = CARDS.filter((c) => c.set === set)
        return (
          <section key={set} id={`set-${set}`} className="set-section">
            <h3 className="display text-4xl">
              {SETS[set].name}{' '}
              <span className="text-chalk/65">{inSet.filter((c) => owned[c.id]).length}/{inSet.length}</span>
            </h3>
            {[...RARITIES].reverse().map((rarity) => {
              const cards = inSet.filter((c) => c.rarity === rarity).sort((a, b) => b.overall - a.overall)
              return (
                <section key={rarity} className="mt-8" style={{ '--rarity': RARITY_INFO[rarity].color } as CSSProperties}>
                  <h4 className="display mb-3 text-2xl" style={{ color: 'var(--rarity)' }}>
                    {RARITY_INFO[rarity].label}{' '}
                    <span className="text-chalk/65">{cards.filter((c) => owned[c.id]).length}/{cards.length}</span>
                  </h4>
                  <ul className="collection">
                    {cards.map((card) => (
                      <li key={card.id}>
                        {owned[card.id] ? (
                          <>
                            <button
                              type="button"
                              className="card-open"
                              aria-label={`View ${card.player.first} ${card.player.last} full screen`}
                              onClick={() => setViewing(card)}
                            >
                              <Tilt><PlayerCard card={card} /></Tilt>
                            </button>
                            {owned[card.id] > 1 && (
                              <>
                                <span className="count display">×{owned[card.id]}</span>
                                <button
                                  type="button"
                                  className="btn-small sell"
                                  aria-label={`Sell one spare ${card.player.first} ${card.player.last} for ${SELL_VALUE[rarity]} coins`}
                                  onClick={() => { onSell(card); sound.coins() }}
                                >
                                  Sell 1 <Coins amount={SELL_VALUE[rarity]} />
                                </button>
                              </>
                            )}
                          </>
                        ) : (
                          <div className="missing display">
                            <span className="sr-only">Not collected: </span>{card.player.position}
                            <small>{rarity === 'boss' ? 'High Stakes packs only' : card.edition}</small>
                          </div>
                        )}
                      </li>
                    ))}
                  </ul>
                </section>
              )
            })}
          </section>
        )
      })}
      {viewing && <CardViewer card={viewing} onClose={() => setViewing(null)} />}
    </section>
  )
}
