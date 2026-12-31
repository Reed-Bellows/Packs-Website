import { LEVELS, teamLineup, TEAM_IDS, type Level } from '../data/opponents'
import { PLAYOFFS } from '../data/playoffs'
import type { TeamId } from '../data/teams'
import { recordMatch, type Outcome, type Save } from './economy'
import { rateLineup } from './lineup'
import { simulate } from './match'

type Rng = () => number

/** Who's in a bracket spot: the player, or one of the league's teams. */
export type Entrant = 'you' | TeamId

export interface Game { round: number; a: Entrant; b: Entrant; score: [number, number]; winner: Entrant }

/**
 * A playoff run: eight teams, three rounds, single elimination. Saved between games.
 * Spots pair up 0-1, 2-3, 4-5, 6-7; winners keep their order into the next round.
 */
export interface PlayoffRun {
  level: Level
  seeds: Entrant[]
  /** The overall each computer team aims for. */
  targets: Partial<Record<TeamId, number>>
  /** Every game played so far, in bracket order within each round. */
  games: Game[]
  status: 'playing' | 'out' | 'champion'
  /** Set at kickoff of the player's game and cleared at the final whistle; still set means they left. */
  inGame: boolean
}

export const ROUNDS = 3

/**
 * Lays out a bracket so each round is harder than the last: the quarterfinal opponent sits at
 * the first target, the other side of your half around the second, and the other half around the third.
 */
export function newRun(level: Level, rng: Rng): PlayoffRun {
  const teams = [...TEAM_IDS]
  for (let i = teams.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1))
    ;[teams[i], teams[j]] = [teams[j], teams[i]]
  }
  const [t0, t1, t2] = PLAYOFFS[level].targets
  const aims = [t0, t1 + 1, t1 - 1, t2 + 1, t2 - 2, t2, t2 - 1]
  const rivals = teams.slice(0, 7)
  return {
    level,
    seeds: ['you', ...rivals],
    targets: Object.fromEntries(rivals.map((t, i) => [t, aims[i]])),
    games: [],
    status: 'playing',
    inGame: false,
  }
}

/** The teams still in at the start of a round, in bracket order. */
export function field(run: PlayoffRun, round: number): Entrant[] {
  let teams = run.seeds
  for (let r = 0; r < round; r++) {
    const played = run.games.filter((g) => g.round === r)
    if (played.length < teams.length / 2) return []
    teams = played.map((g) => g.winner)
  }
  return teams
}

/** The round the player is up to, or null once they're out or have won it all. */
export function currentRound(run: PlayoffRun): number | null {
  if (run.status !== 'playing') return null
  for (let r = 0; r < ROUNDS; r++) if (!run.games.some((g) => g.round === r && (g.a === 'you' || g.b === 'you'))) return r
  return null
}

export function opponent(run: PlayoffRun): TeamId | null {
  const r = currentRound(run)
  if (r === null) return null
  const teams = field(run, r)
  const i = teams.indexOf('you')
  return i < 0 ? null : (teams[i ^ 1] as TeamId)
}

/**
 * The ratings a playoff's opponents really come out at, weakest first round to strongest final.
 * Shown instead of the aims, which the cards can't always reach.
 */
export function ratingRange(level: Level): [number, number] {
  const [first, , last] = PLAYOFFS[level].targets
  const ratings = (target: number) => TEAM_IDS.map((t) => rateLineup(teamLineup(t, target)).rating ?? 0)
  return [Math.min(...ratings(first)), Math.max(...ratings(last))]
}

export const lineupOf = (run: PlayoffRun, team: TeamId) => teamLineup(team, run.targets[team] ?? LEVELS[run.level].target)

/** Plays a game between two computer teams. Playoff games always have a winner. */
function playOut(run: PlayoffRun, a: TeamId, b: TeamId, round: number, rng: Rng): Game {
  const r = simulate([{ name: a, lineup: lineupOf(run, a) }, { name: b, lineup: lineupOf(run, b) }], rng, undefined, { playoff: true })
  return { round, a, b, score: r.score, winner: r.winner === 0 ? a : b }
}

/** Plays every game left in a round, keeping the bracket order. `yours` fills the player's spot. */
function finishRound(run: PlayoffRun, round: number, rng: Rng, yours?: Game): Game[] {
  const teams = field(run, round)
  const games: Game[] = []
  for (let i = 0; i < teams.length; i += 2) {
    const [a, b] = [teams[i], teams[i + 1]]
    games.push(a === 'you' || b === 'you' ? yours! : playOut(run, a as TeamId, b as TeamId, round, rng))
  }
  return games
}

/** Pays the entry fee and starts a run. Null without enough coins, or with a run still going. */
export function enterPlayoff(save: Save, level: Level, rng: Rng): Save | null {
  if (save.playoff?.status === 'playing' || save.coins < PLAYOFFS[level].fee) return null
  return { ...save, coins: save.coins - PLAYOFFS[level].fee, playoff: newRun(level, rng) }
}

/** Marks the player's game as under way, so leaving before the end counts as a loss. */
export function kickOff(save: Save): Save {
  return save.playoff && currentRound(save.playoff) !== null ? { ...save, playoff: { ...save.playoff, inGame: true } } : save
}

/**
 * Records the player's game: pays it like any match, plays the rest of the round, and moves the
 * bracket on. Losing ends the run, and the rest of the bracket is played out to crown a champion.
 */
export function finishGame(save: Save, score: [number, number], today: string, rng: Rng): Save {
  const run = save.playoff
  const round = run && currentRound(run)
  if (!run || round === null || round === undefined) return save
  const rival = opponent(run)!
  const won = score[0] > score[1]
  const outcome: Outcome = won ? 'win' : 'loss'
  const yours: Game = { round, a: 'you', b: rival, score, winner: won ? 'you' : rival }
  let next: PlayoffRun = { ...run, inGame: false, games: [...run.games, ...finishRound(run, round, rng, yours)] }
  let paid = recordMatch(save, run.level, outcome, today)

  if (!won) {
    next = { ...next, status: 'out' }
    for (let r = round + 1; r < ROUNDS; r++) next = { ...next, games: [...next.games, ...finishRound(next, r, rng)] }
  } else if (round === ROUNDS - 1) {
    next = { ...next, status: 'champion' }
    const { prize } = PLAYOFFS[run.level]
    paid = {
      ...paid,
      coins: paid.coins + (prize.coins ?? 0),
      freeHighStakes: paid.freeHighStakes + (prize.highStakes ?? 0),
      trophies: { ...paid.trophies, [run.level]: (paid.trophies[run.level] ?? 0) + 1 },
    }
  }
  return { ...paid, playoff: next }
}

/** A game the player kicked off but never finished counts as a loss. */
export function forfeitIfLeft(save: Save, today: string, rng: Rng): Save {
  if (!save.playoff?.inGame) return save
  return finishGame(save, [0, 1], today, rng)
}

/** Walks away from a run. The entry fee isn't refunded. */
export function abandon(save: Save, today: string, rng: Rng): Save {
  const run = save.playoff
  if (!run || run.status !== 'playing') return save
  if (run.inGame) return forfeitIfLeft(save, today, rng)
  return { ...save, playoff: { ...run, status: 'out' } }
}

/** The champion of a finished bracket, if it's been decided. */
export function champion(run: PlayoffRun): Entrant | null {
  return run.games.find((g) => g.round === ROUNDS - 1)?.winner ?? null
}

/** Rebuilds a saved run, or returns null if it's missing or damaged. */
export function cleanRun(raw: unknown): PlayoffRun | null {
  if (typeof raw !== 'object' || raw === null) return null
  const r = raw as Record<string, unknown>
  const entrant = (e: unknown): e is Entrant => e === 'you' || (TEAM_IDS as unknown[]).includes(e)
  const seeds = Array.isArray(r.seeds) ? r.seeds : []
  if (!(typeof r.level === 'string' && r.level in LEVELS)) return null
  if (seeds.length !== 8 || !seeds.every(entrant) || seeds.filter((s) => s === 'you').length !== 1 || new Set(seeds).size !== 8) return null
  if (!['playing', 'out', 'champion'].includes(r.status as string)) return null
  const targets: Partial<Record<TeamId, number>> = {}
  const rawTargets = typeof r.targets === 'object' && r.targets !== null ? (r.targets as Record<string, unknown>) : {}
  for (const t of seeds) if (t !== 'you') targets[t] = typeof rawTargets[t] === 'number' ? (rawTargets[t] as number) : LEVELS[r.level as Level].target
  const games = (Array.isArray(r.games) ? r.games : []).filter((g): g is Game => {
    if (typeof g !== 'object' || g === null) return false
    const x = g as Record<string, unknown>
    return typeof x.round === 'number' && entrant(x.a) && entrant(x.b) && entrant(x.winner)
      && Array.isArray(x.score) && x.score.length === 2 && x.score.every((n) => typeof n === 'number')
  })
  return { level: r.level as Level, seeds: seeds as Entrant[], targets, games, status: r.status as PlayoffRun['status'], inGame: r.inGame === true }
}
