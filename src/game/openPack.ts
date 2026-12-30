import { CARDS, RARITIES, RARITY_INFO, rarityRank, type Card, type Rarity } from '../data/cards'

export const PACK_SIZE = 5
type Rng = () => number

export function rollRarity(rng: Rng = Math.random): Rarity {
  let roll = rng()
  for (const rarity of RARITIES) {
    roll -= RARITY_INFO[rarity].odds
    if (roll < 0) return rarity
  }
  return 'common' // only reachable through floating point drift
}

/**
 * Rarity is rolled first, then a card within it, so adding cards never shifts the odds.
 * A card won't repeat inside a pack unless its whole rarity has already been used up.
 * Sorted worst to best so the best pull is revealed last.
 */
export function openPack(rng: Rng = Math.random, guaranteed?: Rarity): Card[] {
  const pulled: Card[] = []
  for (let i = 0; i < PACK_SIZE; i++) {
    const rarity = i === 0 && guaranteed ? guaranteed : rollRarity(rng)
    const pool = CARDS.filter((c) => c.rarity === rarity)
    const fresh = pool.filter((c) => !pulled.includes(c))
    const from = fresh.length ? fresh : pool
    pulled.push(from[Math.floor(rng() * from.length)])
  }
  return pulled.sort(
    (a, b) => rarityRank(a.rarity) - rarityRank(b.rarity) || a.overall - b.overall,
  )
}
