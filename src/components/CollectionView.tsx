import type { CSSProperties } from 'react'
import { CARDS, RARITIES, RARITY_INFO } from '../data/cards'
import { SETS } from '../data/sets'
import type { Collection } from '../lib/storage'
import { PlayerCard, Tilt } from './PlayerCard'

export function CollectionView({ owned, onOpenPacks }: { owned: Collection; onOpenPacks: () => void }) {
  const found = CARDS.filter((c) => owned[c.id]).length

  return (
    <section className="mx-auto w-full max-w-6xl px-4 pt-6 pb-20 sm:px-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="display text-5xl">{SETS['series-one'].name}</h2>
          <p className="text-chalk/75">{found} of {CARDS.length} cards collected</p>
        </div>
        <button type="button" className="btn" onClick={onOpenPacks}>Open packs</button>
      </div>
      <progress className="progress" value={found} max={CARDS.length} aria-label="Collection progress" />

      {[...RARITIES].reverse().map((rarity) => {
        const cards = CARDS.filter((c) => c.rarity === rarity).sort((a, b) => b.overall - a.overall)
        return (
          <section key={rarity} className="mt-10" style={{ '--rarity': RARITY_INFO[rarity].color } as CSSProperties}>
            <h3 className="display mb-3 text-2xl" style={{ color: 'var(--rarity)' }}>
              {RARITY_INFO[rarity].label}{' '}
              <span className="text-chalk/65">{cards.filter((c) => owned[c.id]).length}/{cards.length}</span>
            </h3>
            <ul className="collection">
              {cards.map((card) => (
                <li key={card.id}>
                  {owned[card.id] ? (
                    <>
                      <Tilt><PlayerCard card={card} /></Tilt>
                      {owned[card.id] > 1 && <span className="count display">×{owned[card.id]}</span>}
                    </>
                  ) : (
                    <div className="missing display">
                      <span className="sr-only">Not collected: </span>{card.player.position}
                      <small>{card.edition}</small>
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
}
