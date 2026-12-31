import { describe, expect, it } from 'vitest'
import { LEVEL_IDS, opponentLineup, TEAM_IDS, type Level } from '../data/opponents'
import { rateLineup } from './lineup'
import { canPlay, MAX_CALLS, playMatch, simulate, teamRatings, unitsOf, type Team } from './match'
import { seeded } from './seeded'

const team = (level: Level, i: number): Team => ({ name: 'T', lineup: opponentLineup(TEAM_IDS[i % TEAM_IDS.length], level) })

/** Plays `n` games of a level against another, both sides played by the computer. */
function series(a: Level, b: Level, n: number, seed: number) {
  const rng = seeded(seed)
  let wins = 0, ties = 0, points = 0
  for (let i = 0; i < n; i++) {
    const r = simulate([team(a, i), team(b, i + 3)], rng)
    if (r.winner === 0) wins++
    if (r.winner === null) ties++
    points += r.score[0] + r.score[1]
  }
  return { win: wins / n, tie: ties / n, points: points / n }
}

describe('opponents', () => {
  it('fields a full lineup for every team at every level, stronger at each level', () => {
    let last = 0
    for (const level of LEVEL_IDS) {
      const ratings = TEAM_IDS.map((t) => rateLineup(opponentLineup(t, level)).rating!)
      for (const t of TEAM_IDS) expect(canPlay(opponentLineup(t, level)), `${t} ${level}`).toBe(true)
      const low = Math.min(...ratings)
      expect(low, level).toBeGreaterThan(last)
      last = Math.max(...ratings)
    }
  })
})

describe('match balance', () => {
  it('is a coin flip between equal levels, with realistic scores and very few ties', () => {
    const even = series('pro', 'pro', 3000, 1)
    expect(even.win).toBeGreaterThan(0.42)
    expect(even.win).toBeLessThan(0.58)
    expect(even.points).toBeGreaterThan(28)
    expect(even.points).toBeLessThan(55)
    expect(even.tie).toBeLessThan(0.005)
  })
  it('favours the stronger team, but upsets still happen', () => {
    const up = series('pro', 'all-pro', 2000, 2)
    expect(up.win).toBeGreaterThan(0.06) // the underdog wins sometimes
    expect(up.win).toBeLessThan(0.3)
    expect(series('legend', 'rookie', 500, 3).win).toBeGreaterThan(0.95)
  })
  it('gives the same game for the same seed', () => {
    const a = simulate([team('pro', 0), team('pro', 1)], seeded(7))
    const b = simulate([team('pro', 0), team('pro', 1)], seeded(7))
    expect(a).toEqual(b)
  })
})

describe('playoff games', () => {
  it('never end in a tie', () => {
    const rng = seeded(12)
    for (let i = 0; i < 3000; i++) {
      const r = simulate([team('rookie', i), team('rookie', i + 4)], rng, undefined, { playoff: true })
      expect(r.winner).not.toBeNull()
    }
  })
})

describe('decisions', () => {
  it('always asks for a halftime plan, and asks at most a couple of other calls', () => {
    const rng = seeded(4)
    for (let i = 0; i < 300; i++) {
      const game = playMatch([team('all-pro', i), team('all-pro', i + 1)], rng)
      const asked: string[] = []
      let step = game.next()
      while (!step.done) {
        if (step.value.kind === 'decision') asked.push(step.value.decision.title)
        step = game.next(undefined)
      }
      expect(asked.filter((t) => t.startsWith('Halftime'))).toHaveLength(1)
      expect(asked.length).toBeLessThanOrEqual(MAX_CALLS + 1)
    }
  })
  it('only offers choices that make sense, and uses the one picked', () => {
    const rng = seeded(8)
    let fourths = 0
    for (let i = 0; i < 200; i++) {
      const game = playMatch([team('pro', i), team('pro', i + 2)], rng)
      let step = game.next()
      let expectStop = false
      while (!step.done) {
        let answer
        if (step.value.kind === 'decision') {
          const { options, title } = step.value.decision
          expect(options.length).toBeGreaterThanOrEqual(2)
          if (title.startsWith('4th')) {
            fourths++
            expect(options.map((o) => o.choice)).toContain('go')
            answer = 'go' as const
            expectStop = true
          }
        } else if (expectStop && step.value.kind === 'play') {
          // Going for it always produces a conversion or a stop, never a punt or a kick.
          expect(step.value.text).toMatch(/4th down/)
          expectStop = false
        }
        step = game.next(answer)
      }
    }
    expect(fourths).toBeGreaterThan(20)
  })
})

describe('halftime', () => {
  it('shows the same ratings for the same teams in every game', () => {
    const teams: [Team, Team] = [team('pro', 0), team('pro', 1)]
    const hints = new Set<string>()
    for (let seed = 1; seed <= 20; seed++) {
      const game = playMatch(teams, seeded(seed))
      let step = game.next()
      while (!step.done) {
        if (step.value.kind === 'decision' && step.value.decision.title.startsWith('Halftime')) {
          hints.add(step.value.decision.options.map((o) => o.hint).join(' | '))
          break
        }
        step = game.next(undefined)
      }
    }
    expect(hints.size).toBe(1)
    const [hint] = hints
    const yours = teamRatings(teams[0].lineup)!, theirs = teamRatings(teams[1].lineup)!
    expect(hint).toContain(`Your passing ${yours.passing} vs their pass defense ${theirs.passDefense}`)
    expect(hint).toContain(`Your rushing ${yours.rushing} vs their run defense ${theirs.runDefense}`)
  })
})

describe('units', () => {
  it('needs a full lineup', () => {
    expect(canPlay({})).toBe(false)
    expect(() => unitsOf({})).toThrow()
  })
})
