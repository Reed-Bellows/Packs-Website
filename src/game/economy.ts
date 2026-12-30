import { CARDS, type Card, type Rarity } from '../data/cards'
import type { Lineup } from './lineup'

// Coins are play money: they are only ever earned in the game and can't be bought or cashed out.
export const PACK_PRICE = 100
export const STARTING_COINS = 1500

/**
 * What the game pays for a spare copy. Balanced so an average pack of duplicates returns
 * about 470% of PACK_PRICE (there's a test for it). That's deliberately generous: new cards don't
 * sell, and at this level packs pay for themselves on average from about the fifth one.
 */
export const SELL_VALUE: Record<Rarity, number> = {
  common: 40,
  uncommon: 75,
  rare: 150,
  epic: 450,
  legendary: 1800,
}

/** Coins for each day of the ladder. It starts over after the last one. */
export const DAILY_REWARDS = [450, 525, 600, 675, 750, 900, 1500] as const

/** Card id -> number of copies owned. */
export type Collection = Record<string, number>

export interface Save {
  owned: Collection
  coins: number
  /** Total daily rewards ever claimed; gives the place on the ladder. */
  claims: number
  /** Local date of the last claim as YYYY-MM-DD, or '' if never. */
  lastClaim: string
  lineup: Lineup
}

/** The player's local calendar date. YYYY-MM-DD sorts correctly as plain text. */
export function localDate(d = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

export const canClaim = (save: Save, today: string) => today > save.lastClaim
export const ladderDay = (claims: number) => claims % DAILY_REWARDS.length

export function claimDaily(save: Save, today: string): Save {
  if (!canClaim(save, today)) return save
  return {
    ...save,
    coins: save.coins + DAILY_REWARDS[ladderDay(save.claims)],
    claims: save.claims + 1,
    lastClaim: today,
  }
}

/** Pays for a pack and adds its cards. Returns null if there aren't enough coins. */
export function buyPack(save: Save, cards: readonly Card[]): Save | null {
  if (save.coins < PACK_PRICE) return null
  const owned = { ...save.owned }
  for (const { id } of cards) owned[id] = (owned[id] ?? 0) + 1
  return { ...save, owned, coins: save.coins - PACK_PRICE }
}

/** Every copy beyond the first, and what they're worth together. */
export function spares(owned: Collection): { count: number; value: number } {
  let count = 0
  let value = 0
  for (const { id, rarity } of CARDS) {
    const extra = Math.max(0, (owned[id] ?? 0) - 1)
    count += extra
    value += extra * SELL_VALUE[rarity]
  }
  return { count, value }
}

/** Sells one spare copy. The last copy of a card is never sold. */
export function sellSpare(save: Save, card: Card): Save {
  const have = save.owned[card.id] ?? 0
  if (have < 2) return save
  return { ...save, owned: { ...save.owned, [card.id]: have - 1 }, coins: save.coins + SELL_VALUE[card.rarity] }
}

export function sellAllSpares(save: Save): Save {
  const owned = Object.fromEntries(Object.entries(save.owned).map(([id, n]) => [id, Math.min(n, 1)]))
  return { ...save, owned, coins: save.coins + spares(save.owned).value }
}
