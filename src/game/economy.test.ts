import { describe, expect, it } from 'vitest'
import { CARDS, RARITIES, RARITY_INFO } from '../data/cards'
import {
  buyPack, canClaim, claimDaily, DAILY_REWARDS, localDate, PACK_PRICE, SELL_VALUE, sellAllSpares, sellSpare, spares,
  type Save,
} from './economy'
import { PACK_SIZE } from './openPack'

const save = (over: Partial<Save> = {}): Save => ({ owned: {}, coins: 0, claims: 0, lastClaim: '', lineup: {}, ...over })
const common = CARDS.find((c) => c.rarity === 'common')!
const legendary = CARDS.find((c) => c.rarity === 'legendary')!

describe('balance', () => {
  it('returns about 470% of the price when an average pack is all duplicates', () => {
    const average = PACK_SIZE * RARITIES.reduce((n, r) => n + RARITY_INFO[r].odds * SELL_VALUE[r], 0)
    expect(average / PACK_PRICE).toBeCloseTo(4.7, 1)
  })
  it('always gives enough for a pack each day', () => {
    expect(Math.min(...DAILY_REWARDS)).toBeGreaterThanOrEqual(PACK_PRICE)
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
    expect(buyPack(save({ coins: PACK_PRICE }), [common, common])).toMatchObject({ coins: 0, owned: { [common.id]: 2 } })
    expect(buyPack(save({ coins: PACK_PRICE - 1 }), [common])).toBeNull()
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
