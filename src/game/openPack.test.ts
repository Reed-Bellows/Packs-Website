import { describe, expect, it } from 'vitest'
import { CARDS, RARITIES, RARITY_INFO, type Rarity } from '../data/cards'
import { PLAYERS } from '../data/players'
import { openPack, PACK_SIZE, rollRarity } from './openPack'

/** Seeded generator (mulberry32) so the simulation gives the same result every run. */
function seeded(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

describe('data', () => {
  it('has odds that add up to 100%', () => {
    expect(RARITIES.reduce((n, r) => n + RARITY_INFO[r].odds, 0)).toBeCloseTo(1)
  })
  it('has unique ids and a card in every rarity', () => {
    expect(new Set(PLAYERS.map((p) => p.id)).size).toBe(PLAYERS.length)
    expect(new Set(CARDS.map((c) => c.id)).size).toBe(CARDS.length)
    // Ids are saved in browsers, so shipped ones must keep working.
    for (const id of ['crowhurst-base', 'bramblett-playoff-hero', 'ferro-breakout'])
      expect(CARDS.some((c) => c.id === id), id).toBe(true)
    for (const r of RARITIES) expect(CARDS.some((c) => c.rarity === r)).toBe(true)
  })
})

describe('openPack', () => {
  it('matches the published odds over 100,000 packs', () => {
    const rng = seeded(42)
    const counts = Object.fromEntries(RARITIES.map((r) => [r, 0])) as Record<Rarity, number>
    const packs = 100_000
    for (let i = 0; i < packs; i++) for (const c of openPack(rng)) counts[c.rarity]++
    for (const r of RARITIES) {
      const { odds } = RARITY_INFO[r]
      const actual = counts[r] / (packs * PACK_SIZE)
      expect(Math.abs(actual - odds) / odds, r).toBeLessThan(0.05)
    }
  })
  it('returns a full pack with no needless repeats', () => {
    const rng = seeded(7)
    for (let i = 0; i < 2_000; i++) {
      const pack = openPack(rng)
      expect(pack).toHaveLength(PACK_SIZE)
      for (const r of RARITIES) {
        const got = pack.filter((c) => c.rarity === r)
        const pool = CARDS.filter((c) => c.rarity === r).length
        expect(new Set(got).size).toBe(Math.min(got.length, pool))
      }
    }
  })
  it('honours a guaranteed rarity, in any slot', () => {
    const rng = seeded(1)
    const slots = new Set<number>()
    for (let i = 0; i < 200; i++) {
      const slot = openPack(rng, 'legendary').findIndex((c) => c.rarity === 'legendary')
      expect(slot).toBeGreaterThanOrEqual(0)
      slots.add(slot)
    }
    expect(slots.size).toBe(PACK_SIZE)
  })
  it('handles both ends of the random range', () => {
    expect(rollRarity(() => 0)).toBe('common')
    expect(rollRarity(() => 0.9999)).toBe('legendary')
  })
})
