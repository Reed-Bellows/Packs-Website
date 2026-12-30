import { PLAYERS, type Player } from './players'
import type { SetId } from './sets'

/** Lowest to highest. Order matters: rarityRank compares positions in this list. */
export const RARITIES = ['common', 'uncommon', 'rare', 'epic', 'legendary'] as const
export type Rarity = (typeof RARITIES)[number]

export const RARITY_INFO: Record<Rarity, { label: string; odds: number; color: string }> = {
  common: { label: 'Common', odds: 0.6, color: '#a9b5ae' },
  uncommon: { label: 'Uncommon', odds: 0.25, color: '#4fd18b' },
  rare: { label: 'Rare', odds: 0.1, color: '#45aaff' },
  epic: { label: 'Epic', odds: 0.04, color: '#e05cff' },
  legendary: { label: 'Legendary', odds: 0.01, color: '#ffc02e' },
}

export const rarityRank = (r: Rarity) => RARITIES.indexOf(r)

/** Rarities that get their own animation, chosen by the card's set. */
export type BigRarity = Extract<Rarity, 'epic' | 'legendary'>
export const isBigPull = (r: Rarity): r is BigRarity => r === 'epic' || r === 'legendary'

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

function baseRarity(overall: number): Rarity {
  if (overall >= 93) return 'legendary'
  if (overall >= 89) return 'epic'
  if (overall >= 82) return 'rare'
  if (overall >= 74) return 'uncommon'
  return 'common'
}

const cap = (n: number) => Math.min(99, n)

const baseCards: Card[] = PLAYERS.map((player) => ({
  id: `${player.id}-base`,
  set: 'series-one',
  player,
  edition: 'Base',
  rarity: baseRarity(player.overall),
  overall: player.overall,
  stats: player.stats,
}))

function special(playerId: string, edition: string, rarity: Rarity, boost: number): Card {
  const player = PLAYERS.find((x) => x.id === playerId)
  if (!player) throw new Error(`Unknown player: ${playerId}`)
  const [a, b, c, d] = player.stats
  return {
    id: `${playerId}-${edition.toLowerCase().replaceAll(' ', '-')}`,
    set: 'series-one',
    player,
    edition,
    rarity,
    overall: cap(player.overall + boost),
    stats: [cap(a + boost), cap(b + boost), cap(c + boost), cap(d + boost)],
  }
}

export const CARDS: readonly Card[] = [
  ...baseCards,
  special('bramblett', 'Playoff Hero', 'legendary', 10),
  special('rourke', 'Playoff Hero', 'epic', 7),
  special('quillfeather', 'Breakout', 'epic', 11),
  special('ferro', 'Breakout', 'rare', 17),
]
