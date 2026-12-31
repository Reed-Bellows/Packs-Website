import { FROZEN_FIELD_PLAYERS, MOLTEN_PLAYERS, PLAYERS, SERIES_ONE_PLAYERS, type Player } from './players'
import { SETS, type SetId } from './sets'

/** Lowest to highest. Order matters: rarityRank compares positions in this list. */
export const RARITIES = ['common', 'uncommon', 'rare', 'epic', 'legendary', 'boss'] as const
export type Rarity = (typeof RARITIES)[number]

/** Odds belong to each pack, in data/packs.ts. */
export const RARITY_INFO: Record<Rarity, { label: string; color: string }> = {
  common: { label: 'Common', color: '#a9b5ae' },
  uncommon: { label: 'Uncommon', color: '#4fd18b' },
  rare: { label: 'Rare', color: '#45aaff' },
  epic: { label: 'Epic', color: '#e05cff' },
  legendary: { label: 'Legendary', color: '#ffc02e' },
  boss: { label: 'Boss', color: '#ff3344' },
}

export const rarityRank = (r: Rarity) => RARITIES.indexOf(r)

/** Rarities that get a full-screen animation, chosen by the card's set. */
export type BigRarity = Extract<Rarity, 'epic' | 'legendary' | 'boss'>
export const isBigPull = (r: Rarity): r is BigRarity => r === 'epic' || r === 'legendary' || r === 'boss'

export interface Card {
  /** Saved in players' collections, so never change one that has shipped. */
  id: string
  set: SetId
  player: Player
  edition: string
  rarity: Rarity
  overall: number
  stats: Player['stats']
}

/** 98 and 99 overall players are Bosses, which only come out of High Stakes packs. */
function baseRarity(overall: number): Rarity {
  if (overall >= 98) return 'boss'
  if (overall >= 93) return 'legendary'
  if (overall >= 89) return 'epic'
  if (overall >= 82) return 'rare'
  if (overall >= 74) return 'uncommon'
  return 'common'
}

const cap = (n: number) => Math.min(99, n)

const baseCards = (set: SetId, players: readonly Player[]): Card[] =>
  players.map((player) => ({
    id: `${player.id}-base`,
    set,
    player,
    edition: SETS[set].baseEdition,
    rarity: baseRarity(player.overall),
    overall: player.overall,
    stats: player.stats,
  }))

/** An extra, boosted card for an existing player. */
function special(set: SetId, playerId: string, edition: string, rarity: Rarity, boost: number): Card {
  const player = PLAYERS.find((x) => x.id === playerId)
  if (!player) throw new Error(`Unknown player: ${playerId}`)
  const [a, b, c, d] = player.stats
  return {
    id: `${playerId}-${edition.toLowerCase().replaceAll(' ', '-')}`,
    set,
    player,
    edition,
    rarity,
    overall: cap(player.overall + boost),
    stats: [cap(a + boost), cap(b + boost), cap(c + boost), cap(d + boost)],
  }
}

export const CARDS: readonly Card[] = [
  ...baseCards('series-one', SERIES_ONE_PLAYERS),
  special('series-one', 'bramblett', 'Playoff Hero', 'legendary', 10),
  special('series-one', 'rourke', 'Playoff Hero', 'epic', 7),
  special('series-one', 'quillfeather', 'Breakout', 'epic', 11),
  special('series-one', 'ferro', 'Breakout', 'rare', 17),

  ...baseCards('frozen-field', FROZEN_FIELD_PLAYERS),
  special('frozen-field', 'crowhurst', 'Cold Front', 'legendary', 4),
  special('frozen-field', 'winterbourne', 'Cold Front', 'epic', 14),
  special('frozen-field', 'halvorsen', 'Cold Front', 'rare', 8),

  ...baseCards('molten', MOLTEN_PLAYERS),
  special('molten', 'santavelli', 'Forged', 'legendary', 5),
  special('molten', 'ostrander', 'Forged', 'epic', 12),
  special('molten', 'grubb', 'Forged', 'rare', 9),
]

export const CARDS_BY_ID: ReadonlyMap<string, Card> = new Map(CARDS.map((c) => [c.id, c]))
