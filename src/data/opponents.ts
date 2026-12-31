import { CARDS, type Card } from './cards'
import { TEAMS, type TeamId } from './teams'
import { LINEUP_SLOTS, type Lineup } from '../game/lineup'

export type Level = 'rookie' | 'pro' | 'all-pro' | 'legend'

export interface LevelInfo {
  name: string
  /** The overall the computer aims for in every spot. */
  target: number
  /** Coins for a win and for a loss. Low levels pay little, so they can't be farmed. */
  win: number
  loss: number
}

export const LEVELS: Record<Level, LevelInfo> = {
  rookie: { name: 'Rookie', target: 66, win: 20, loss: 0 },
  pro: { name: 'Pro', target: 75, win: 40, loss: 5 },
  'all-pro': { name: 'All-Pro', target: 84, win: 90, loss: 10 },
  legend: { name: 'Legend', target: 90, win: 160, loss: 20 },
}
export const LEVEL_IDS = Object.keys(LEVELS) as Level[]
export const TEAM_IDS = Object.keys(TEAMS) as TeamId[]

/** How much the computer prefers a team's own players, in overall points. */
const LOYALTY = 6

const built = new Map<string, Lineup>()

/** A computer team at one of the four difficulties. */
export const opponentLineup = (team: TeamId, level: Level): Lineup => teamLineup(team, LEVELS[level].target)

/**
 * A computer team: one of the league's teams, picking from every card in the game. It aims for
 * `target` overall in each spot and leans on its own players.
 */
export function teamLineup(team: TeamId, target: number): Lineup {
  const key = `${team}:${target}`
  const cached = built.get(key)
  if (cached) return cached
  const fit = (c: Card) => Math.abs(c.overall - target) - (c.player.team === team ? LOYALTY : 0)
  const used = new Set<string>()
  const lineup: Lineup = {}
  for (const slot of LINEUP_SLOTS) {
    const pick = CARDS
      .filter((c) => (slot.positions as readonly string[]).includes(c.player.position) && !used.has(c.player.id))
      .sort((a, b) => fit(a) - fit(b) || b.overall - a.overall)[0]
    if (!pick) continue
    used.add(pick.player.id)
    lineup[slot.id] = pick.id
  }
  built.set(key, lineup)
  return lineup
}
