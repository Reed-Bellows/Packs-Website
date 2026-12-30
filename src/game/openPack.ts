import type { SetId } from '../data/sets'
import { CARDS, RARITIES, type Card, type Rarity } from '../data/cards'
import type { PackType } from '../data/packs'

type Rng = () => number

/** Forces one card in a pack. Only used to preview animations in development. */
export interface Guarantee { rarity: Rarity; set?: SetId }

export function rollRarity(odds: PackType['odds'], rng: Rng = Math.random): Rarity {
  let roll = rng()
  for (const rarity of RARITIES) {
    roll -= odds[rarity]
    if (roll < 0) return rarity
  }
  return 'common' // only reachable through floating point drift
}

/**
 * Rarity is rolled first, then a card within it from any set, so adding cards never shifts the odds.
 * A card won't repeat inside a pack unless its whole rarity has already been used up.
 * Cards come out in random order, so a card's place in the row says nothing about its rarity.
 */
export function openPack(pack: PackType, rng: Rng = Math.random, guaranteed?: Guarantee): Card[] {
  const pulled: Card[] = []
  const guaranteedSlot = guaranteed ? Math.floor(rng() * pack.size) : -1
  for (let i = 0; i < pack.size; i++) {
    const forced = i === guaranteedSlot ? guaranteed : undefined
    const rarity = forced?.rarity ?? rollRarity(pack.odds, rng)
    const pool = CARDS.filter((c) => c.rarity === rarity && (!forced?.set || c.set === forced.set))
    const fresh = pool.filter((c) => !pulled.includes(c))
    const from = fresh.length ? fresh : pool
    pulled.push(from[Math.floor(rng() * from.length)])
  }
  return pulled
}
