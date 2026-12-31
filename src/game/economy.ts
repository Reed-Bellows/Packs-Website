import { CARDS, type Card, type Rarity } from '../data/cards'
import { MILESTONES, MILESTONES_BY_ID, isReached, type Milestone } from '../data/milestones'
import { LEVELS, type Level } from '../data/opponents'
import type { PackType } from '../data/packs'
import type { PlayoffRun } from './playoffs'
import type { Lineup } from './lineup'

// Coins are play money: they are only ever earned in the game and can't be bought or cashed out.
export const STARTING_COINS = 1500

/** How often everyone gets a free basic pack. The first one is ready straight away. */
export const FREE_PACK_MS = 5 * 60_000

/**
 * What the game pays for a spare copy. Balanced so an average basic pack of duplicates breaks
 * even (there's a test for it): flipping basic packs keeps you going but doesn't make you rich.
 * High Stakes packs lose about 30% on average; the chance is a Boss, which sells for 3x the price.
 */
export const SELL_VALUE: Record<Rarity, number> = {
  common: 8,
  uncommon: 15,
  rare: 30,
  epic: 110,
  legendary: 400,
  boss: 3000,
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
  /** When the last free basic pack was taken, in ms since 1970; 0 if never. */
  lastFreePack: number
  /** Ids of milestones whose reward has been taken. */
  claimed: string[]
  /** High Stakes packs won from milestones, not yet opened. */
  freeHighStakes: number
  /** Match results so far. */
  record: { wins: number; losses: number; ties: number }
  /** Local date of the last first-win-of-the-day bonus, or '' if never. */
  lastWinBonus: string
  /** The current or most recent playoff run. */
  playoff: PlayoffRun | null
  /** Playoff championships won at each level. */
  trophies: Partial<Record<Level, number>>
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

/** Milliseconds until the next free basic pack; 0 once it's ready. */
export function freePackIn(save: Save, now: number): number {
  return Math.max(0, FREE_PACK_MS - Math.max(0, now - save.lastFreePack))
}

/**
 * Adds a pack's cards and pays for it. A ready free pack is used before any coins are spent.
 * Returns null if it can't be had.
 */
export function buyPack(save: Save, pack: PackType, cards: readonly Card[], now: number): Save | null {
  const owned = { ...save.owned }
  for (const { id } of cards) owned[id] = (owned[id] ?? 0) + 1
  if (pack.id === 'basic' && freePackIn(save, now) === 0) return { ...save, owned, lastFreePack: now }
  if (pack.id === 'high-stakes' && save.freeHighStakes > 0) return { ...save, owned, freeHighStakes: save.freeHighStakes - 1 }
  if (save.coins >= pack.price) return { ...save, owned, coins: save.coins - pack.price }
  return null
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

/**
 * Milestones reached but not yet claimed. Anyone who collected before milestones existed
 * finds everything they've already reached waiting here.
 */
export const claimable = (save: Save): Milestone[] =>
  MILESTONES.filter((m) => !save.claimed.includes(m.id) && isReached(m, save.owned))

/** Pays a reached milestone's reward, once. */
export function claimMilestone(save: Save, id: string): Save {
  const m = MILESTONES_BY_ID.get(id)
  if (!m || save.claimed.includes(id) || !isReached(m, save.owned)) return save
  return {
    ...save,
    coins: save.coins + (m.reward.coins ?? 0),
    freeHighStakes: save.freeHighStakes + (m.reward.highStakes ?? 0),
    claimed: [...save.claimed, id],
  }
}

export const claimAllMilestones = (save: Save): Save => claimable(save).reduce((s, m) => claimMilestone(s, m.id), save)

/** Paid once a day, for the first win at any difficulty. */
export const FIRST_WIN_BONUS = 300

export type Outcome = 'win' | 'loss' | 'tie'

/** What a match pays. A tie pays half a win. */
export function matchEarnings(save: Save, level: Level, outcome: Outcome, today: string): { coins: number; bonus: number } {
  const { win, loss } = LEVELS[level]
  const coins = outcome === 'win' ? win : outcome === 'tie' ? Math.round(win / 2) : loss
  const bonus = outcome === 'win' && today > save.lastWinBonus ? FIRST_WIN_BONUS : 0
  return { coins, bonus }
}

export function recordMatch(save: Save, level: Level, outcome: Outcome, today: string): Save {
  const { coins, bonus } = matchEarnings(save, level, outcome, today)
  const key = outcome === 'win' ? 'wins' : outcome === 'loss' ? 'losses' : 'ties'
  return {
    ...save,
    coins: save.coins + coins + bonus,
    record: { ...save.record, [key]: save.record[key] + 1 },
    lastWinBonus: bonus ? today : save.lastWinBonus,
  }
}
