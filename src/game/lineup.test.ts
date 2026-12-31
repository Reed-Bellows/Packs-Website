import { describe, expect, it } from 'vitest'
import { CARDS, CARDS_BY_ID } from '../data/cards'
import { bestLineup, cleanLineup, eligibleCards, LINEUP_SLOTS, lineupScore, rateLineup, setSlot, type Lineup } from './lineup'

const card = (id: string) => CARDS_BY_ID.get(id)!
const everything = Object.fromEntries(CARDS.map((c) => [c.id, 1]))
const players = (l: Lineup) => Object.values(l).map((id) => card(id).player.id)

describe('setSlot', () => {
  it('replaces another version of the same player instead of using them twice', () => {
    const l = setSlot(setSlot({}, 'wr1', card('ferro-base')), 'wr2', card('ferro-breakout'))
    expect(l).toEqual({ wr2: 'ferro-breakout' })
  })
  it('swaps two slots when the player is already in the other one', () => {
    const l = setSlot({ wr1: 'lachance-base', wr2: 'sato-base' }, 'wr1', card('sato-base'))
    expect(l).toEqual({ wr1: 'sato-base', wr2: 'lachance-base' })
  })
  it('upgrades a card in place and clears a slot', () => {
    expect(setSlot({ rb: 'bramblett-base' }, 'rb', card('bramblett-playoff-hero'))).toEqual({ rb: 'bramblett-playoff-hero' })
    expect(setSlot({ rb: 'bramblett-base', qb: 'okonma-base' }, 'rb', null)).toEqual({ qb: 'okonma-base' })
  })
})

describe('cleanLineup', () => {
  it('drops unowned, unknown, misplaced and repeated players', () => {
    const owned = { 'ferro-base': 1, 'ferro-breakout': 1, 'okonma-base': 1 }
    expect(cleanLineup(
      { qb: 'okonma-base', rb: 'okonma-base', wr1: 'ferro-base', wr2: 'ferro-breakout', te: 'halvorsen-base', dl: 'nope', lb: 7 },
      owned,
    )).toEqual({ qb: 'okonma-base', wr1: 'ferro-base' })
  })
})

describe('rateLineup', () => {
  it('has no rating until every spot is filled', () => {
    expect(rateLineup({})).toMatchObject({ filled: 0, average: 0, chemistry: 0, rating: null })
    expect(rateLineup({ qb: 'okonma-base' })).toMatchObject({ filled: 1, average: 82, rating: null })
  })
  it('gives nothing for two teammates, +1 for three and +2 for four', () => {
    const two: Lineup = { qb: 'solbergson-base', te: 'halvorsen-base' }
    const three: Lineup = { ...two, wr1: 'sato-base' }
    const four: Lineup = { ...three, db: 'winterbourne-base' }
    expect(rateLineup(two)).toMatchObject({ chemistry: 0, links: [], nearly: [{ name: 'Glaciers', count: 2 }] })
    expect(rateLineup(three)).toMatchObject({ chemistry: 1, links: [{ name: 'Glaciers', count: 3, bonus: 1 }], nearly: [] })
    expect(rateLineup(four)).toMatchObject({ chemistry: 2 })
  })
  it('uses the same rule for play styles', () => {
    const two: Lineup = { wr1: 'ferro-base', wr2: 'spragley-base' }
    expect(rateLineup(two).chemistry).toBe(0)
    expect(rateLineup({ ...two, te: 'karhula-base' })).toMatchObject({ chemistry: 1, links: [{ name: 'Possession', count: 3 }] })
  })
})

describe('the card pool', () => {
  it('has a star (93 or better) for every lineup spot, so the best teams can reach the high 90s', () => {
    const all = Object.fromEntries(CARDS.map((c) => [c.id, 1]))
    for (const slot of LINEUP_SLOTS) {
      expect(Math.max(...eligibleCards(all, slot).map((c) => c.overall)), slot.id).toBeGreaterThanOrEqual(93)
    }
    expect(rateLineup(bestLineup(all)).rating!).toBeGreaterThanOrEqual(97)
  })
})

describe('bestLineup', () => {
  it('fills every spot with eligible players, each used once', () => {
    const l = bestLineup(everything)
    expect(Object.keys(l)).toHaveLength(LINEUP_SLOTS.length)
    expect(new Set(players(l)).size).toBe(LINEUP_SLOTS.length)
    expect(cleanLineup(l, everything)).toEqual(l)
    expect(rateLineup(l).rating).toBeLessThanOrEqual(99)
  })
  it('is at least as good as simply taking the highest overalls', () => {
    const used = new Set<string>()
    const plain: Lineup = {}
    for (const slot of LINEUP_SLOTS) {
      const pick = eligibleCards(everything, slot).find((c) => !used.has(c.player.id))!
      used.add(pick.player.id)
      plain[slot.id] = pick.id
    }
    expect(rateLineup(bestLineup(everything)).rating!).toBeGreaterThanOrEqual(rateLineup(plain).rating!)
  })
  it('matches a full search of every possible lineup for small collections', () => {
    let seed = 11
    const rng = () => (seed = (seed * 48271) % 2147483647) / 2147483647
    const value = lineupScore
    for (let round = 0; round < 25; round++) {
      // About 24 cards, however many the game has, so the full search stays quick as sets are added.
      const owned = Object.fromEntries(CARDS.filter(() => rng() < 24 / CARDS.length).map((c) => [c.id, 1]))
      let top = 0
      const search = (i: number, l: Lineup, used: string[]) => {
        if (i === LINEUP_SLOTS.length) {
          top = Math.max(top, value(l))
          return
        }
        const slot = LINEUP_SLOTS[i]
        const cards = eligibleCards(owned, slot).filter((c) => !used.includes(c.player.id))
        if (!cards.length) search(i + 1, l, used)
        for (const c of cards) search(i + 1, { ...l, [slot.id]: c.id }, [...used, c.player.id])
      }
      search(0, {}, [])
      expect(value(bestLineup(owned)), `round ${round}`).toBeCloseTo(top, 6)
    }
  })
  it('plays every Boss when you own them all', () => {
    const l = bestLineup(everything)
    const bosses = CARDS.filter((c) => c.rarity === 'boss').map((c) => c.id)
    for (const id of bosses) expect(Object.values(l), id).toContain(id)
  })
  it('copes with a nearly empty collection', () => {
    expect(bestLineup({})).toEqual({})
    expect(bestLineup({ 'ferro-base': 1, 'pickering-base': 2 })).toEqual({ wr1: 'ferro-base', k: 'pickering-base' })
  })
})
