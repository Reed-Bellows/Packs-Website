import type { Card } from '../data/cards'
import { POSITION_STATS } from '../data/players'
import { cardIn, LINEUP_SLOTS, rateLineup, type Lineup, type SlotId } from './lineup'

type Rng = () => number

/** The halftime game plan: how often the offense throws. */
export type Plan = 'air' | 'balanced' | 'ground'
const PASS_RATE: Record<Plan, number> = { air: 0.7, balanced: 0.55, ground: 0.36 }

export type Choice = Plan | 'go' | 'fg' | 'punt' | 'kick' | 'two'
export interface Option { choice: Choice; label: string; hint: string }
export interface Decision { title: string; detail: string; options: Option[] }

/** A side of the match. Side 0 is always the player. */
export interface Team { name: string; lineup: Lineup }

export interface Snapshot {
  score: [number, number]
  /** 1-4, then 5 and 6 for overtime. */
  period: number
  /** Seconds left in the period. */
  clock: number
  /** Who has the ball. */
  offense: 0 | 1
  /** Ball position, 0-100 from the offense's own goal line. */
  yardline: number
}

export type Highlight = 'touchdown' | 'field-goal' | 'turnover' | 'safety' | 'stop'
export type MatchEvent =
  | ({ kind: 'play'; text: string; team: 0 | 1; highlight?: Highlight } & Snapshot)
  /** An ordinary down with nothing to say: just where the ball and clock are now. */
  | ({ kind: 'tick' } & Snapshot)
  | ({ kind: 'period'; text: string } & Snapshot)
  | ({ kind: 'decision'; decision: Decision } & Snapshot)

export interface MatchResult {
  score: [number, number]
  /** Null for a tie. */
  winner: 0 | 1 | null
  overtime: boolean
  /** The player's standout player, with a line about why. */
  mvp: { card: Card; line: string }
}

const PERIOD = 15 * 60
const OVERTIME = 15 * 60
const MAX_PERIODS = 6 // four quarters and up to two overtime periods, so a tie is very rare
/** Playoff games keep going into overtime until someone scores. This is only a safety stop. */
const PLAYOFF_PERIODS = 40

/** Most decisions the player is asked in a game, besides the halftime plan. */
export const MAX_CALLS = 2

const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n))
const mean = (...xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length

function stat(card: Card, label: string): number {
  const i = POSITION_STATS[card.player.position].indexOf(label)
  return i >= 0 ? card.stats[i] : card.overall
}

/**
 * A lineup's strengths. Each unit is half the players' overalls and half the stats that matter
 * for the job, so better players always count. Chemistry gives every unit a small lift.
 */
export function unitsOf(lineup: Lineup) {
  const c = (id: SlotId) => {
    const card = cardIn(lineup, id)
    if (!card) throw new Error(`Lineup is missing ${id}`)
    return card
  }
  const [qb, rb, wr1, wr2, te, ol, dl, lb, db, k] = (['qb', 'rb', 'wr1', 'wr2', 'te', 'ol', 'dl', 'lb', 'db', 'k'] as const).map(c)
  const chem = rateLineup(lineup).bonus
  const wr = (w: Card) => mean(stat(w, 'CAT'), stat(w, 'RTE'), stat(w, 'SPD'))
  /** Half the players' overalls (weighted like the stats), half the stats. */
  const unit = (stats: number, ...players: Card[]) => (stats + mean(...players.map((p) => p.overall))) / 2 + chem
  return {
    passing: unit(mean(stat(qb, 'THR'), stat(qb, 'ACC'), stat(qb, 'AWR'), wr(wr1), wr(wr2), stat(te, 'CAT')), qb, qb, qb, wr1, wr2, te),
    running: unit(mean(mean(stat(rb, 'SPD'), stat(rb, 'AGI'), stat(rb, 'STR')), stat(ol, 'BLK'), stat(ol, 'STR'), stat(te, 'BLK')), rb, ol, ol, te),
    protection: unit(mean(stat(ol, 'BLK'), stat(ol, 'AWR'), stat(te, 'BLK')), ol, ol, te),
    coverage: unit(mean(stat(db, 'COV'), stat(db, 'SPD'), stat(lb, 'COV'), stat(dl, 'RSH')), db, db, lb, dl),
    runStopping: unit(mean(stat(dl, 'STR'), stat(dl, 'TKL'), stat(lb, 'TKL'), stat(lb, 'STR'), stat(db, 'TKL')), dl, dl, lb, lb, db),
    passRush: unit(stat(dl, 'RSH'), dl),
    kickAccuracy: stat(k, 'ACC'),
    kickPower: stat(k, 'PWR'),
    cards: { qb, rb, wr1, wr2, te, ol, dl, lb, db, k },
  }
}
type Units = ReturnType<typeof unitsOf>

/**
 * The ratings shown to the player: passing, rushing, defense and special teams. They come from the same
 * units the game uses, without the hidden form swing, so a lineup always shows the same numbers.
 */
export function teamRatings(lineup: Lineup) {
  if (!canPlay(lineup)) return null
  const u = unitsOf(lineup)
  const r = (n: number) => Math.min(99, Math.round(n))
  return {
    passing: r(u.passing),
    rushing: r(u.running),
    defense: r(mean(u.coverage, u.runStopping)),
    /** The kicker's accuracy and power: what decides field goals in the game. */
    specialTeams: r(mean(u.kickAccuracy, u.kickPower)),
    passDefense: r(u.coverage),
    runDefense: r(u.runStopping),
  }
}

/** Tuning, checked by the balance tests in match.test.ts. */
const FORM = {
  /** How far a team's play can swing on the day, in rating points either way (roughly). */
  swing: 6,
  passYards: 9,
  runYards: 4.4,
}

/** Every team has good and bad days: a hidden swing for the whole match, so upsets happen. */
function withForm(u: Units, rng: Rng): Units {
  const form = (rng() + rng() + rng() - 1.5) * FORM.swing
  return {
    ...u,
    passing: u.passing + form, running: u.running + form, protection: u.protection + form,
    coverage: u.coverage + form, runStopping: u.runStopping + form, passRush: u.passRush + form,
  }
}

export const canPlay = (lineup: Lineup) => LINEUP_SLOTS.every((s) => cardIn(lineup, s.id))

/** Field goal distance in yards from a yardline: the end zone plus the hold. */
const kickDistance = (yardline: number) => 100 - yardline + 17
const fgRange = (u: Units) => Math.round(46 + u.kickPower * 0.1)
export function fgChance(u: Units, yardline: number): number {
  const d = kickDistance(yardline)
  if (d > fgRange(u)) return 0
  return clamp(0.99 - Math.max(0, d - 20) * (0.0105 - (u.kickAccuracy - 70) * 0.0002), 0.1, 0.99)
}
const conversionChance = (off: Units, def: Units) => clamp(0.48 + (mean(off.passing, off.running) - mean(def.coverage, def.runStopping)) * 0.006, 0.3, 0.65)
const shortYardageChance = (off: Units, def: Units, togo: number) =>
  clamp(0.72 - (togo - 1) * 0.09 + (off.running - def.runStopping) * 0.006, 0.2, 0.85)
const pct = (p: number) => `${Math.round(p * 100)}%`

const ordinal = (n: number) => ['', '1st', '2nd', '3rd', '4th'][n] ?? `${n}th`
const lastName = (c: Card) => c.player.last

interface Tally { yards: number; tds: number; sacks: number; picks: number; kicks: number }

/**
 * Plays a match one down at a time. Yields what happens for the play-by-play; when the player
 * has a call to make it yields a decision and expects the choice back from `next(choice)`.
 */
export function* playMatch(teams: [Team, Team], rng: Rng, { playoff = false } = {}): Generator<MatchEvent, MatchResult, Choice | undefined> {
  const maxPeriods = playoff ? PLAYOFF_PERIODS : MAX_PERIODS
  const units = [withForm(unitsOf(teams[0].lineup), rng), withForm(unitsOf(teams[1].lineup), rng)] as const
  // What the halftime choice shows: the teams' real ratings, not today's hidden form.
  const shown = [teamRatings(teams[0].lineup)!, teamRatings(teams[1].lineup)!] as const
  const score: [number, number] = [0, 0]
  const plans: [Plan, Plan] = ['balanced', 'balanced']
  const tally = new Map<Card, Tally>()
  const credit = (card: Card, add: Partial<Tally>) => {
    const t = tally.get(card) ?? { yards: 0, tds: 0, sacks: 0, picks: 0, kicks: 0 }
    for (const [k, v] of Object.entries(add) as [keyof Tally, number][]) t[k] += v
    tally.set(card, t)
  }
  let calls = 0
  let period = 1
  let clock = PERIOD
  let offense: 0 | 1 = rng() < 0.5 ? 0 : 1
  const receivesSecondHalf: 0 | 1 = offense === 0 ? 1 : 0
  let yardline = 25
  let down = 1
  let togo = 10

  const snap = (): Snapshot => ({ score: [score[0], score[1]], period, clock, offense, yardline })
  const play = (text: string, highlight?: Highlight): MatchEvent => ({ kind: 'play', text, team: offense, highlight, ...snap() })
  const name = (side: 0 | 1) => teams[side].name
  const flip = (to: number) => {
    offense = offense === 0 ? 1 : 0
    yardline = clamp(to, 1, 99)
    down = 1
    togo = 10
  }
  const kickoff = () => flip(25)
  const overtime = () => period > 4
  const lead = (side: 0 | 1) => score[side] - score[side === 0 ? 1 : 0]
  const late = () => period >= 4 && clock < 300
  // Overtime is sudden death: the first score ends it.
  const decided = () => overtime() && score[0] !== score[1]

  const decide = function* (decision: Decision, fallback: Choice): Generator<MatchEvent, Choice, Choice | undefined> {
    if (offense !== 0 || calls >= MAX_CALLS) return fallback
    calls++
    const answer = yield { kind: 'decision', decision, ...snap() }
    return decision.options.some((o) => o.choice === answer) ? answer! : fallback
  }

  const afterTouchdown = function* (): Generator<MatchEvent, void, Choice | undefined> {
    if (overtime()) return // sudden death: no try needed
    const o = units[offense], d = units[offense === 0 ? 1 : 0]
    const behind = lead(offense)
    const aiTwo = period >= 4 && (behind === -2 || behind === -5 || behind === -9)
    let choice: Choice = aiTwo ? 'two' : 'kick'
    if (period >= 3 && Math.abs(behind) <= 8) {
      const two = conversionChance(o, d)
      choice = yield* decide({
        title: 'Touchdown! Kick or go for two?',
        detail: `It's ${score[0]}-${score[1]}: ${behind > 0 ? `you lead by ${behind}` : behind < 0 ? `you trail by ${-behind}` : 'all square'}`,
        options: [
          { choice: 'kick', label: 'Kick the extra point', hint: `${pct(0.97)} for 1 point` },
          { choice: 'two', label: 'Go for two', hint: `${pct(two)} for 2 points` },
        ],
      }, choice)
    }
    if (choice === 'two') {
      if (rng() < conversionChance(o, d)) {
        score[offense] += 2
        yield play(`${name(offense)} convert the two-point try!`)
      } else yield play(`The two-point try is stopped`)
    } else if (rng() < 0.97) score[offense] += 1
    else yield play(`${lastName(o.cards.k)} misses the extra point`)
  }

  while (period <= maxPeriods) {
    const o = units[offense], d = units[offense === 0 ? 1 : 0]
    const oc = o.cards, dc = d.cards

    // ---- Fourth down: kick, punt or go for it ----
    if (down === 4) {
      const fg = fgChance(o, yardline)
      const convert = shortYardageChance(o, d, togo)
      let ai: Choice = 'punt' as Choice
      const needTd = late() && lead(offense) < -3
      if ((late() && lead(offense) < 0 && (needTd || fg < 0.3)) || (togo <= 1 && yardline >= 45)) ai = 'go'
      else if (fg >= 0.45 && !needTd) ai = 'fg'
      else if (togo <= 2 && yardline >= 55) ai = 'go'
      else if (overtime() && fg > 0.2) ai = 'fg'
      let choice = ai
      if (yardline >= 50 && togo <= 5) {
        const options: Option[] = [{ choice: 'go', label: 'Go for it', hint: `About ${pct(convert)} to get ${togo} ${togo === 1 ? 'yard' : 'yards'}` }]
        if (fg > 0) options.push({ choice: 'fg', label: 'Kick a field goal', hint: `${kickDistance(yardline)} yards, about ${pct(fg)}` })
        if (yardline < 75) options.push({ choice: 'punt', label: 'Punt', hint: 'Pin them deep' })
        choice = yield* decide({
          title: `4th and ${togo} at the ${yardline > 50 ? `${name(1)} ${100 - yardline}` : 'fifty'}`,
          detail: `${score[0]}-${score[1]}, ${period > 4 ? 'overtime' : `${ordinal(period)} quarter`}, ${Math.ceil(clock / 60)} min left`,
          options,
        }, ai)
      }
      clock = Math.max(0, clock - 8)
      if (choice === 'fg') {
        if (rng() < fg) {
          score[offense] += 3
          credit(oc.k, { kicks: 1 })
          yield play(`${lastName(oc.k)} drills a ${kickDistance(yardline)}-yard field goal`, 'field-goal')
          if (decided()) break
          kickoff()
        } else {
          yield play(`${lastName(oc.k)}'s ${kickDistance(yardline)}-yard try is no good`, 'stop')
          flip(100 - Math.max(yardline, 20))
        }
      } else if (choice === 'punt') {
        const landing = yardline + 36 + Math.round(rng() * 14)
        yield play(`${name(offense)} punt it away`)
        flip(landing >= 100 ? 20 : 100 - landing)
      } else if (rng() < convert) {
        // Going for it: decided as one short-yardage play.
        clock = Math.max(0, clock - 30)
        const gain = togo + Math.round(rng() * 3)
        yardline += gain
        yield play(`${lastName(rng() < 0.5 ? oc.rb : oc.qb)} converts on 4th down!`)
        if (yardline >= 100) {
          score[offense] += 6
          credit(oc.rb, { tds: 1 })
          yield play(`TOUCHDOWN! ${lastName(oc.rb)} pushes into the end zone`, 'touchdown')
          if (decided()) break
          yield* afterTouchdown()
          kickoff()
        } else {
          down = 1
          togo = Math.min(10, 100 - yardline)
        }
      } else {
        clock = Math.max(0, clock - 30)
        yield play(`Stopped short on 4th down! ${lastName(dc.lb)} makes the stop`, 'stop')
        flip(100 - yardline)
      }
    } else {
      // ---- A normal down: run or pass ----
      const passRate = clamp(PASS_RATE[plans[offense]] + (togo >= 8 ? 0.15 : togo <= 2 ? -0.15 : 0) + (late() && lead(offense) < 0 ? 0.2 : 0), 0.15, 0.9)
      let gain = 0
      let highlight: Highlight | undefined
      let text = ''
      let turnover = false
      let notable = false // worth a line in the play-by-play
      let scorers: Card[] = []
      if (rng() < passRate) {
        const edge = (o.passing - d.coverage) / 100
        const pressure = (d.passRush - o.protection) / 100
        const sack = clamp(0.06 + pressure * 0.2, 0.02, 0.14)
        const pick = clamp(0.024 - edge * 0.04, 0.008, 0.05)
        const complete = clamp(0.66 + edge * 0.6 - pressure * 0.15, 0.42, 0.85)
        const r = rng()
        if (r < sack) {
          gain = -(4 + Math.floor(rng() * 6))
          credit(dc.dl, { sacks: 1 })
          text = `${lastName(dc.dl)} sacks ${lastName(oc.qb)} for a loss of ${-gain}`
          notable = true
          clock -= 35
        } else if (r < sack + pick) {
          const by = rng() < 0.7 ? dc.db : dc.lb
          credit(by, { picks: 1 })
          text = `INTERCEPTED! ${lastName(by)} picks off ${lastName(oc.qb)}`
          highlight = 'turnover'
          turnover = true
          clock -= 20
        } else if (rng() < complete) {
          const targets: [Card, number][] = [[oc.wr1, stat(oc.wr1, 'CAT')], [oc.wr2, stat(oc.wr2, 'CAT') * 0.8], [oc.te, stat(oc.te, 'CAT') * 0.55], [oc.rb, 25]]
          let pickT = rng() * targets.reduce((n, [, w]) => n + w, 0)
          const to = targets.find(([, w]) => (pickT -= w) < 0)?.[0] ?? oc.wr1
          gain = Math.round(2 + (FORM.passYards + edge * 12) * -Math.log(1 - rng() * 0.999))
          gain = Math.min(gain, 100 - yardline)
          credit(oc.qb, { yards: gain })
          credit(to, { yards: gain })
          scorers = [oc.qb, to]
          notable = gain >= 15
          text = yardline + gain >= 100
            ? `TOUCHDOWN! ${lastName(oc.qb)} finds ${lastName(to)} from ${gain} yards out`
            : `${lastName(oc.qb)} hits ${lastName(to)} for ${gain} yards`
          clock -= 33
        } else {
          clock -= 6
        }
      } else {
        const edge = (o.running - d.runStopping) / 100
        if (rng() < 0.011) {
          text = `FUMBLE! ${lastName(dc.lb)} recovers`
          highlight = 'turnover'
          turnover = true
        } else {
          gain = Math.round((FORM.runYards + edge * 9) * -Math.log(1 - rng() * 0.999)) - (rng() < 0.18 ? 1 + Math.floor(rng() * 3) : 0)
          gain = Math.min(gain, 100 - yardline)
          credit(oc.rb, { yards: gain })
          scorers = [oc.rb]
          notable = gain >= 12
          text = yardline + gain >= 100
            ? `TOUCHDOWN! ${lastName(oc.rb)} runs it in from ${gain} yards`
            : gain >= 12 ? `${lastName(oc.rb)} breaks free for ${gain} yards` : ''
        }
        clock -= 38
      }
      clock = Math.max(0, clock)

      if (turnover) {
        yield play(text, highlight)
        flip(100 - yardline + Math.round(rng() * 8))
      } else {
        yardline += gain
        if (yardline >= 100) {
          score[offense] += 6
          for (const c of scorers) credit(c, { tds: 1 })
          yield play(text, 'touchdown')
          if (decided()) break
          yield* afterTouchdown()
          kickoff()
        } else if (yardline <= 0) {
          score[offense === 0 ? 1 : 0] += 2
          yield play(`SAFETY! ${lastName(dc.dl)} drops ${lastName(oc.qb)} in the end zone`, 'safety')
          if (decided()) break
          flip(35) // free kick
        } else {
          yield notable ? play(text) : { kind: 'tick', ...snap() }
          if (gain >= togo) {
            down = 1
            togo = Math.min(10, 100 - yardline)
          } else {
            down++
            togo -= gain
          }
        }
      }
    }

    // ---- The clock ----
    if (clock > 0) continue
    if (period === 4 && score[0] !== score[1]) break
    if (period >= 5 && (score[0] !== score[1] || period === maxPeriods)) break
    if (period === 2) {
      period = 3
      clock = PERIOD
      yield { kind: 'period', text: 'Halftime', ...snap() }
      const yourPlan = (yield {
        kind: 'decision',
        decision: {
          title: 'Halftime: pick your game plan',
          detail: `${score[0]}-${score[1]}. Your offense will lean on what you choose.`,
          options: [
            { choice: 'air', label: 'Air it out', hint: `Your passing ${shown[0].passing} vs their pass defense ${shown[1].passDefense}` },
            { choice: 'balanced', label: 'Stay balanced', hint: 'Mix the run and the pass' },
            { choice: 'ground', label: 'Pound the rock', hint: `Your rushing ${shown[0].rushing} vs their run defense ${shown[1].runDefense}` },
          ],
        },
        ...snap(),
      }) as Choice | undefined
      plans[0] = yourPlan === 'air' || yourPlan === 'ground' ? yourPlan : 'balanced'
      // The computer leans on whichever of its units has the bigger edge.
      plans[1] = units[1].passing - units[0].coverage > units[1].running - units[0].runStopping + 3 ? 'air'
        : units[1].running - units[0].runStopping > units[1].passing - units[0].coverage + 3 ? 'ground' : 'balanced'
      offense = receivesSecondHalf === 0 ? 1 : 0 // kickoff() hands it to the receiving team
      kickoff()
    } else if (period >= 4) {
      period++
      clock = OVERTIME
      yield { kind: 'period', text: period === 5 ? 'Overtime! Next score wins' : `${ordinal(period - 4)} overtime`, ...snap() }
      offense = rng() < 0.5 ? 0 : 1
      kickoff()
    } else {
      period++
      clock = PERIOD
      yield { kind: 'period', text: `End of the ${ordinal(period - 1)} quarter`, ...snap() }
    }
  }

  const winner = score[0] > score[1] ? 0 : score[1] > score[0] ? 1 : null
  return { score: [score[0], score[1]], winner, overtime: period > 4, mvp: mostValuable(units[0].cards, tally) }
}

function mostValuable(cards: Units['cards'], tally: Map<Card, Tally>): MatchResult['mvp'] {
  const worth = (t: Tally) => t.tds * 60 + t.yards + t.sacks * 35 + t.picks * 50 + t.kicks * 20
  const yours = Object.values(cards)
  const best = yours
    .map((card) => ({ card, t: tally.get(card) }))
    .filter((x): x is { card: Card; t: Tally } => !!x.t)
    .sort((a, b) => worth(b.t) - worth(a.t))[0]
  if (!best) return { card: cards.qb, line: 'Led the offense' }
  const { card, t } = best
  const parts = [
    t.yards > 0 && `${t.yards} yards`,
    t.tds > 0 && `${t.tds} ${t.tds === 1 ? 'touchdown' : 'touchdowns'}`,
    t.sacks > 0 && `${t.sacks} ${t.sacks === 1 ? 'sack' : 'sacks'}`,
    t.picks > 0 && `${t.picks} ${t.picks === 1 ? 'interception' : 'interceptions'}`,
    t.kicks > 0 && `${t.kicks} field ${t.kicks === 1 ? 'goal' : 'goals'}`,
  ].filter(Boolean)
  return { card, line: parts.join(', ') }
}

/** Runs a whole match with the computer's choices standing in for the player's. For tests and balance. */
export function simulate(
  teams: [Team, Team], rng: Rng, choose: (d: Decision) => Choice | undefined = () => undefined, options: { playoff?: boolean } = {},
): MatchResult {
  const game = playMatch(teams, rng, options)
  let step = game.next()
  while (!step.done) step = game.next(step.value.kind === 'decision' ? choose(step.value.decision) : undefined)
  return step.value
}
