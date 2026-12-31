import { describe, expect, it } from 'vitest'
import { CARDS, RARITIES, type Rarity } from '../data/cards'
import { PACK_IDS, PACKS } from '../data/packs'
import { bodyOf, formatHeight, PLAYERS } from '../data/players'
import { SET_IDS } from '../data/sets'
import { openPack, rollRarity } from './openPack'
import { seeded } from './seeded'

describe('data', () => {
  it('has odds that add up to 100% in every pack', () => {
    for (const id of PACK_IDS) expect(RARITIES.reduce((n, r) => n + PACKS[id].odds[r], 0), id).toBeCloseTo(1)
  })
  it('keeps Boss cards out of basic packs, and makes every Boss 98 or 99', () => {
    expect(PACKS.basic.odds.boss).toBe(0)
    expect(PACKS['high-stakes'].odds.boss).toBeGreaterThan(0)
    const bosses = CARDS.filter((c) => c.rarity === 'boss')
    expect(bosses).toHaveLength(7)
    for (const c of bosses) expect(c.overall, c.id).toBeGreaterThanOrEqual(98)
    expect(CARDS.filter((c) => c.overall >= 98 && c.rarity !== 'boss')).toEqual([])
  })
  it('has unique ids and a card in every rarity', () => {
    expect(new Set(PLAYERS.map((p) => p.id)).size).toBe(PLAYERS.length)
    expect(new Set(CARDS.map((c) => c.id)).size).toBe(CARDS.length)
    // Ids are saved in browsers, so shipped ones must keep working.
    const shipped = [
      ...(
        'crowhurst okonma vandersloot bramblett quillfeather dunmarrow lachance sato pettibone ferro ' +
        'halvorsen tuiasina grubb stonebridge mbeki rourke ashdown delacroix winterbourne pickering'
      ).split(' ').map((id) => `${id}-base`),
      'bramblett-playoff-hero', 'rourke-playoff-hero', 'quillfeather-breakout', 'ferro-breakout',
    ]
    for (const id of shipped) expect(CARDS.some((c) => c.id === id), id).toBe(true)
    for (const r of RARITIES) expect(CARDS.some((c) => c.rarity === r)).toBe(true)
  })
})

describe('roster', () => {
  it('has no shared jersey numbers on a team', () => {
    const jerseys = PLAYERS.map((p) => `${p.team} ${p.number}`)
    expect(jerseys.filter((j, i) => jerseys.indexOf(j) !== i)).toEqual([])
  })
  it('has at least three players at every lineup position', () => {
    for (const pos of ['QB', 'RB', 'WR', 'TE', 'OL', 'DL', 'LB', 'CB', 'S', 'K'])
      expect(PLAYERS.filter((p) => p.position === pos).length, pos).toBeGreaterThanOrEqual(3)
  })
  it('has every rarity in every set', () => {
    for (const set of SET_IDS)
      for (const r of RARITIES) expect(CARDS.some((c) => c.set === set && c.rarity === r), `${set} ${r}`).toBe(true)
  })
})

describe('openPack', () => {
  it.each(PACK_IDS)('matches the published odds of the %s pack over 100,000 packs', (id) => {
    const pack = PACKS[id]
    const rng = seeded(42)
    const counts = Object.fromEntries(RARITIES.map((r) => [r, 0])) as Record<Rarity, number>
    const packs = 100_000
    for (let i = 0; i < packs; i++) for (const c of openPack(pack, rng)) counts[c.rarity]++
    for (const r of RARITIES) {
      const odds = pack.odds[r]
      const actual = counts[r] / (packs * pack.size)
      if (odds === 0) expect(counts[r], r).toBe(0)
      else expect(Math.abs(actual - odds) / odds, r).toBeLessThan(0.05)
    }
  })
  it.each(PACK_IDS)('returns a full %s pack with no needless repeats', (id) => {
    const rng = seeded(7)
    for (let i = 0; i < 2_000; i++) {
      const pack = openPack(PACKS[id], rng)
      expect(pack).toHaveLength(PACKS[id].size)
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
      const slot = openPack(PACKS.basic, rng, { rarity: 'legendary', set: 'frozen-field' })
        .findIndex((c) => c.rarity === 'legendary' && c.set === 'frozen-field')
      expect(slot).toBeGreaterThanOrEqual(0)
      slots.add(slot)
    }
    expect(slots.size).toBe(PACKS.basic.size)
  })
  it('handles both ends of the random range', () => {
    expect(rollRarity(PACKS.basic.odds, () => 0)).toBe('common')
    expect(rollRarity(PACKS.basic.odds, () => 0.9999)).toBe('legendary')
    expect(rollRarity(PACKS['high-stakes'].odds, () => 0.9999)).toBe('boss')
  })
})

describe('player builds', () => {
  it('gives every player a believable height and weight for their position, the same every time', () => {
    for (const p of PLAYERS) {
      const { height, weight } = bodyOf(p)
      expect(bodyOf(p)).toEqual({ height, weight })
      expect(height, p.id).toBeGreaterThanOrEqual(68)
      expect(height, p.id).toBeLessThanOrEqual(79)
      expect(weight, p.id).toBeGreaterThanOrEqual(180)
      expect(weight, p.id).toBeLessThanOrEqual(330)
    }
    const avg = (pos: string) => {
      const ws = PLAYERS.filter((p) => p.position === pos).map((p) => bodyOf(p).weight)
      return ws.reduce((a, b) => a + b, 0) / ws.length
    }
    expect(avg('OL')).toBeGreaterThan(avg('LB'))
    expect(avg('LB')).toBeGreaterThan(avg('CB'))
    expect(formatHeight(74)).toBe(`6' 2"`)
  })
})
