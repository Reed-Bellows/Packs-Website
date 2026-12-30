import type { SetId } from '../data/sets'
import { CARDS, RARITIES, RARITY_INFO, type Card, type Rarity } from '../data/cards'

export const PACK_SIZE = 5
type Rng = () => number

/** Forces one card in a pack. Only used to preview animations in development. */
export interface Guarantee { rarity: Rarity; set?: SetId }

export function rollRarity(rng: Rng = Math.random): Rarity {
  let roll = rng()
  for (const rarity of RARITIES) {
    roll -= RARITY_INFO[rarity].odds
    if (roll < 0) return rarity
  }
  return 'common' // only reachable through floating point drift
}

/**
 * Rarity is rolled first, then a card within it from any set, so adding cards never shifts the odds.
 * A card won't repeat inside a pack unless its whole rarity has already been used up.
 * Cards come out in random order, so a card's place in the row says nothing about its rarity.
 */
export function openPack(rng: Rng = Math.random, guaranteed?: Guarantee): Card[] {
  const pulled: Card[] = []
  const guaranteedSlot = guaranteed ? Math.floor(rng() * PACK_SIZE) : -1
  for (let i = 0; i < PACK_SIZE; i++) {
    const forced = i === guaranteedSlot ? guaranteed : undefined
    const rarity = forced?.rarity ?? rollRarity(rng)
    const pool = CARDS.filter((c) => c.rarity === rarity && (!forced?.set || c.set === forced.set))
    const fresh = pool.filter((c) => !pulled.includes(c))
    const from = fresh.length ? fresh : pool
    pulled.push(from[Math.floor(rng() * from.length)])
  }
  return pulled
}
