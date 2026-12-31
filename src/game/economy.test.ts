import { describe, expect, it } from 'vitest'
import { CARDS, RARITIES } from '../data/cards'
import { PACKS, type PackType } from '../data/packs'
import { MILESTONES, MILESTONES_BY_ID } from '../data/milestones'
import {
  buyPack, canClaim, claimable, claimAllMilestones, claimMilestone, FIRST_WIN_BONUS, matchEarnings, recordMatch, claimDaily, DAILY_REWARDS, FREE_PACK_MS, freePackIn, localDate, SELL_VALUE, sellAllSpares, sellSpare,
  spares, STARTING_COINS, type Save,
} from './economy'
import { openPack } from './openPack'
import { seeded } from './seeded'

const save = (over: Partial<Save> = {}): Save => ({ owned: {}, coins: 0, claims: 0, lastClaim: '', lastFreePack: 0, claimed: [], freeHighStakes: 0, record: { wins: 0, losses: 0, ties: 0 }, lastWinBonus: '', playoff: null, trophies: {}, lineup: {}, ...over })
const common = CARDS.find((c) => c.rarity === 'common')!
const legendary = CARDS.find((c) => c.rarity === 'legendary')!
const basic = PACKS.basic
const highStakes = PACKS['high-stakes']
const NOW = 1_800_000_000_000

/** What an average pack is worth when every card in it is a duplicate, as a share of its price. */
const sellBack = (pack: PackType) => (pack.size * RARITIES.reduce((n, r) => n + pack.odds[r] * SELL_VALUE[r], 0)) / pack.price

describe('balance', () => {
  it('lets a basic pack of duplicates break even', () => {
    expect(sellBack(basic)).toBeGreaterThan(0.95)
    expect(sellBack(basic)).toBeLessThanOrEqual(1)
  })
  it('makes High Stakes a gamble: a loss on average, but a Boss is worth more than the pack', () => {
    expect(sellBack(highStakes)).toBeLessThan(0.75)
    expect(SELL_VALUE.boss).toBeGreaterThan(highStakes.price)
  })
  it('always gives enough for a pack each day', () => {
    expect(Math.min(...DAILY_REWARDS)).toBeGreaterThanOrEqual(basic.price)
  })
  it('gives a new player a long first session before the safety net is needed', () => {
    const rng = seeded(3)
    const players = 300
    let total = 0
    for (let i = 0; i < players; i++)
      for (let s = save({ coins: STARTING_COINS }); s.coins >= basic.price; total++)
        s = sellAllSpares(buyPack(s, basic, openPack(basic, rng), NOW)!)
    // About 22 packs on average; well over the handful that would make people leave.
    expect(total / players).toBeGreaterThan(18)
  })
})

describe('free pack', () => {
  it('is ready for everyone straight away, rich or broke', () => {
    expect(freePackIn(save({ coins: 0 }), NOW)).toBe(0)
    expect(freePackIn(save({ coins: 50_000, owned: { [legendary.id]: 4 } }), NOW)).toBe(0)
  })
  it('comes every five minutes, and only for the basic pack', () => {
    const got = buyPack(save(), basic, [common], NOW)!
    expect(got).toMatchObject({ coins: 0, lastFreePack: NOW, owned: { [common.id]: 1 } })
    expect(freePackIn(got, NOW + 1000)).toBe(FREE_PACK_MS - 1000)
    expect(buyPack(got, basic, [common], NOW + FREE_PACK_MS - 1)).toBeNull()
    expect(buyPack(got, basic, [common], NOW + FREE_PACK_MS)).not.toBeNull()
    expect(buyPack(save(), highStakes, [common], NOW)).toBeNull()
  })
  it('is used before any coins are spent', () => {
    expect(buyPack(save({ coins: basic.price }), basic, [common], NOW)).toMatchObject({ coins: basic.price, lastFreePack: NOW })
  })
  it('waits out the timer after a clock is set back', () => {
    expect(freePackIn(save({ lastFreePack: NOW }), NOW - 60_000)).toBe(FREE_PACK_MS)
  })
})

describe('daily reward', () => {
  it('pays once per date', () => {
    const once = claimDaily(save(), '2026-12-31')
    expect(once).toMatchObject({ coins: DAILY_REWARDS[0], claims: 1, lastClaim: '2026-12-31' })
    expect(claimDaily(once, '2026-12-31')).toBe(once)
    expect(claimDaily(once, '2026-12-30')).toBe(once)
    expect(canClaim(once, '2027-01-01')).toBe(true)
  })
  it('keeps its place after a missed day and loops after the last one', () => {
    let s = claimDaily(save(), '2026-01-01')
    s = claimDaily(s, '2026-01-09')
    expect(s.coins).toBe(DAILY_REWARDS[0] + DAILY_REWARDS[1])
    const looped = claimDaily(save({ claims: DAILY_REWARDS.length }), '2026-02-01')
    expect(looped.coins).toBe(DAILY_REWARDS[0])
  })
  it('uses the local date', () => {
    expect(localDate(new Date(2026, 0, 5, 23, 59))).toBe('2026-01-05')
  })
})

describe('packs and selling', () => {
  it('charges for a pack, and refuses without enough coins', () => {
    const waiting = { lastFreePack: NOW } // free pack already taken
    expect(buyPack(save({ ...waiting, coins: basic.price }), basic, [common, common], NOW)).toMatchObject({ coins: 0, owned: { [common.id]: 2 } })
    expect(buyPack(save({ coins: highStakes.price }), highStakes, [common], NOW)).toMatchObject({ coins: 0 })
    expect(buyPack(save({ coins: highStakes.price - 1 }), highStakes, [common], NOW)).toBeNull()
    expect(buyPack(save({ ...waiting, coins: basic.price - 1 }), basic, [common], NOW)).toBeNull()
  })
  it('sells only spares and always keeps one', () => {
    const s = save({ owned: { [common.id]: 3, [legendary.id]: 2 } })
    expect(spares(s.owned)).toEqual({ count: 3, value: 2 * SELL_VALUE.common + SELL_VALUE.legendary })
    expect(sellAllSpares(s)).toMatchObject({ coins: spares(s.owned).value, owned: { [common.id]: 1, [legendary.id]: 1 } })
    const one = save({ owned: { [common.id]: 1 } })
    expect(sellSpare(one, common)).toBe(one)
    expect(sellSpare(s, legendary)).toMatchObject({ coins: SELL_VALUE.legendary, owned: { [legendary.id]: 1 } })
  })
})

describe('milestones', () => {
  const allOwned = Object.fromEntries(CARDS.map((c) => [c.id, 1]))
  it('has unique ids, and each one can be reached', () => {
    expect(new Set(MILESTONES.map((m) => m.id)).size).toBe(MILESTONES.length)
    expect(claimable(save({ owned: allOwned }))).toHaveLength(MILESTONES.length)
    expect(claimable(save())).toEqual([])
  })
  it('pays a reached milestone once, in coins or High Stakes packs', () => {
    const owned = Object.fromEntries(CARDS.slice(0, 10).map((c) => [c.id, 1]))
    const once = claimMilestone(save({ owned }), 'cards-10')
    expect(once).toMatchObject({ coins: MILESTONES_BY_ID.get('cards-10')!.reward.coins, claimed: ['cards-10'] })
    expect(claimMilestone(once, 'cards-10')).toBe(once)
    expect(claimMilestone(save({ owned }), 'cards-20').claimed).toEqual([])
    expect(claimMilestone(save({ owned: allOwned }), 'cards-all').freeHighStakes).toBe(3)
  })
  it('gives a team with a Boss two goals: without the Boss, and with it', () => {
    const noBoss = Object.fromEntries(CARDS.filter((c) => c.rarity !== 'boss').map((c) => [c.id, 1]))
    const roster = MILESTONES_BY_ID.get('team-comets-roster')!
    const full = MILESTONES_BY_ID.get('team-comets')!
    expect(roster.have(noBoss)).toBe(roster.need)
    expect(full.have(noBoss)).toBe(full.need - 1)
    expect(full.have(allOwned)).toBe(full.need)
    // A team with no Boss has just the one.
    expect(MILESTONES_BY_ID.has('team-lanterns')).toBe(true)
    expect(MILESTONES_BY_ID.has('team-lanterns-roster')).toBe(false)
    expect(MILESTONES.filter((m) => m.group === 'teams')).toHaveLength(14)
  })
  it('lets players from before milestones existed claim everything they already reached', () => {
    const veteran = claimAllMilestones(save({ owned: allOwned }))
    expect(veteran.claimed).toHaveLength(MILESTONES.length)
    const coins = MILESTONES.reduce((n, m) => n + (m.reward.coins ?? 0), 0)
    const packs = MILESTONES.reduce((n, m) => n + (m.reward.highStakes ?? 0), 0)
    expect(veteran).toMatchObject({ coins, freeHighStakes: packs })
  })
  it('opens a won High Stakes pack before spending coins', () => {
    const got = buyPack(save({ coins: highStakes.price, freeHighStakes: 2 }), highStakes, [common], NOW)
    expect(got).toMatchObject({ coins: highStakes.price, freeHighStakes: 1 })
  })
})

describe('match rewards', () => {
  it('pays more at higher levels, and little at the bottom', () => {
    const s = save({ lastWinBonus: '2026-12-30' })
    const wins = (['rookie', 'pro', 'all-pro', 'legend'] as const).map((l) => matchEarnings(s, l, 'win', '2026-12-30').coins)
    expect([...wins].sort((a, b) => a - b)).toEqual(wins)
    expect(wins[0]).toBeLessThanOrEqual(25)
    expect(matchEarnings(s, 'rookie', 'loss', '2026-12-30').coins).toBe(0)
  })
  it('adds the first-win bonus once a day, at any level', () => {
    let s = recordMatch(save(), 'rookie', 'loss', '2026-12-30')
    expect(s.lastWinBonus).toBe('')
    s = recordMatch(s, 'rookie', 'win', '2026-12-30')
    expect(s).toMatchObject({ coins: 20 + FIRST_WIN_BONUS, lastWinBonus: '2026-12-30', record: { wins: 1, losses: 1, ties: 0 } })
    s = recordMatch(s, 'legend', 'win', '2026-12-30')
    expect(s.coins).toBe(20 + FIRST_WIN_BONUS + 160) // no second bonus today
    expect(matchEarnings(s, 'pro', 'win', '2026-12-31').bonus).toBe(FIRST_WIN_BONUS)
  })
})
