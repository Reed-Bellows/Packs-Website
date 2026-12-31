import { describe, expect, it } from 'vitest'
import { LEVEL_IDS } from '../data/opponents'
import { PLAYOFFS } from '../data/playoffs'
import type { Save } from './economy'
import { rateLineup } from './lineup'
import {
  abandon, champion, cleanRun, currentRound, enterPlayoff, field, finishGame, forfeitIfLeft, kickOff, lineupOf, newRun, opponent, ratingRange, ROUNDS,
} from './playoffs'
import { seeded } from './seeded'

const save = (over: Partial<Save> = {}): Save => ({
  owned: {}, coins: 0, claims: 0, lastClaim: '', lastFreePack: 0, claimed: [], freeHighStakes: 0,
  record: { wins: 0, losses: 0, ties: 0 }, lastWinBonus: '', playoff: null, trophies: {}, lineup: {}, ...over,
})
const TODAY = '2026-12-31'
const WIN: [number, number] = [24, 10]
const LOSS: [number, number] = [10, 24]

describe('bracket', () => {
  it('has the player and the seven other teams, once each', () => {
    const run = newRun('pro', seeded(1))
    expect(run.seeds).toHaveLength(8)
    expect(new Set(run.seeds).size).toBe(8)
    expect(run.seeds[0]).toBe('you')
  })
  it.each(LEVEL_IDS)('gets harder every round at %s', (level) => {
    // Averaged over many brackets, each round's likely opponent is stronger than the last.
    const rng = seeded(2)
    const sums = [0, 0, 0]
    const n = 40
    for (let i = 0; i < n; i++) {
      const run = newRun(level, rng)
      const rating = (spots: number[]) => spots.reduce((t, s) => t + rateLineup(lineupOf(run, run.seeds[s] as never)).rating!, 0) / spots.length
      sums[0] += rating([1])
      sums[1] += rating([2, 3])
      sums[2] += rating([4, 5, 6, 7])
    }
    expect(sums[1]).toBeGreaterThan(sums[0])
    expect(sums[2]).toBeGreaterThan(sums[1])
  })
  it('moves winners on in order, and plays every other game', () => {
    const rng = seeded(3)
    let s = enterPlayoff(save({ coins: 1000 }), 'rookie', rng)!
    s = finishGame(s, WIN, TODAY, rng)
    expect(s.playoff!.games.filter((g) => g.round === 0)).toHaveLength(4)
    expect(field(s.playoff!, 1)).toHaveLength(4)
    expect(field(s.playoff!, 1)[0]).toBe('you')
    expect(currentRound(s.playoff!)).toBe(1)
    expect(opponent(s.playoff!)).toBe(field(s.playoff!, 1)[1])
  })
})

describe('difficulty', () => {
  it('shows real opponent ratings, getting tougher each round and each level', () => {
    let lastLow = 0
    for (const level of LEVEL_IDS) {
      const [low, high] = ratingRange(level)
      expect(high, level).toBeGreaterThan(low)
      expect(low, level).toBeGreaterThan(lastLow)
      lastLow = low
    }
  })
})

describe('a run', () => {
  it('charges a fee that rises with the difficulty', () => {
    const fees = LEVEL_IDS.map((l) => PLAYOFFS[l].fee)
    expect([...fees].sort((a, b) => a - b)).toEqual(fees)
    expect(enterPlayoff(save({ coins: PLAYOFFS.pro.fee - 1 }), 'pro', seeded(1))).toBeNull()
    expect(enterPlayoff(save({ coins: PLAYOFFS.pro.fee }), 'pro', seeded(1))!.coins).toBe(0)
  })
  it('allows one run at a time', () => {
    const s = enterPlayoff(save({ coins: 1000 }), 'rookie', seeded(1))!
    expect(enterPlayoff(s, 'rookie', seeded(1))).toBeNull()
  })
  it('crowns a champion after three wins and pays the prize, plus each win', () => {
    const rng = seeded(4)
    let s = enterPlayoff(save({ coins: PLAYOFFS.legend.fee, lastWinBonus: TODAY }), 'legend', rng)!
    for (let r = 0; r < ROUNDS; r++) s = finishGame(s, WIN, TODAY, rng)
    expect(s.playoff!.status).toBe('champion')
    expect(champion(s.playoff!)).toBe('you')
    expect(s.freeHighStakes).toBe(2)
    expect(s.trophies.legend).toBe(1)
    expect(s.record.wins).toBe(3)
    expect(s.coins).toBe(3 * 160)
  })
  it('ends on a loss, and plays out the rest of the bracket', () => {
    const rng = seeded(5)
    let s = enterPlayoff(save({ coins: 100 }), 'rookie', rng)!
    s = finishGame(s, LOSS, TODAY, rng)
    expect(s.playoff!.status).toBe('out')
    expect(currentRound(s.playoff!)).toBeNull()
    expect(champion(s.playoff!)).not.toBeNull()
    expect(champion(s.playoff!)).not.toBe('you')
    expect(s.trophies.rookie ?? 0).toBe(0)
  })
  it('counts leaving during a game as a loss', () => {
    const rng = seeded(6)
    let s = enterPlayoff(save({ coins: 100 }), 'rookie', rng)!
    expect(forfeitIfLeft(s, TODAY, rng)).toBe(s) // nothing to forfeit before kickoff
    s = kickOff(s)
    expect(s.playoff!.inGame).toBe(true)
    s = forfeitIfLeft(s, TODAY, rng)
    expect(s.playoff!.status).toBe('out')
    expect(s.record.losses).toBe(1)
  })
  it('can be abandoned, without a refund', () => {
    const s = abandon(enterPlayoff(save({ coins: 100 }), 'rookie', seeded(1))!, TODAY, seeded(1))
    expect(s.playoff!.status).toBe('out')
    expect(s.coins).toBe(100 - PLAYOFFS.rookie.fee)
  })
  it('survives being saved and loaded, and rejects damaged saves', () => {
    const rng = seeded(7)
    let s = enterPlayoff(save({ coins: 100 }), 'rookie', rng)!
    s = finishGame(s, WIN, TODAY, rng)
    expect(cleanRun(JSON.parse(JSON.stringify(s.playoff)))).toEqual(s.playoff)
    expect(cleanRun({ ...s.playoff, seeds: ['you'] })).toBeNull()
    expect(cleanRun('nonsense')).toBeNull()
  })
})
