import type { Rarity } from './cards'

/**
 * The packs on sale. Each has its own price, size and odds, so a rarity can be limited to one
 * pack: Boss cards only ever come out of High Stakes.
 */
export interface PackType {
  id: PackId
  name: string
  price: number
  size: number
  /** Chance per card. Must add up to 1. */
  odds: Record<Rarity, number>
}

export type PackId = 'basic' | 'high-stakes'

export const PACKS: Record<PackId, PackType> = {
  basic: {
    id: 'basic',
    name: 'Basic',
    price: 100,
    size: 5,
    odds: { common: 0.6, uncommon: 0.25, rare: 0.1, epic: 0.04, legendary: 0.01, boss: 0 },
  },
  'high-stakes': {
    id: 'high-stakes',
    name: 'High Stakes',
    price: 1000,
    size: 3,
    odds: { common: 0.3, uncommon: 0.25, rare: 0.25, epic: 0.12, legendary: 0.06, boss: 0.02 },
  },
}

export const PACK_IDS = Object.keys(PACKS) as PackId[]
