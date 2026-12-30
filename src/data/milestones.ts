import type { Collection } from '../game/economy'
import { CARDS, RARITIES, RARITY_INFO, type Card, type Rarity } from './cards'
import { PLAYERS, type Player } from './players'
import { SET_IDS, SETS } from './sets'
import { TEAMS, type TeamId } from './teams'

/** Small milestones pay coins; big ones pay free High Stakes packs. */
export interface Reward { coins?: number; highStakes?: number }

export type MilestoneGroup = 'collector' | 'firsts' | 'teams' | 'sets'
export const GROUP_NAMES: Record<MilestoneGroup, string> = {
  collector: 'Collector', firsts: 'Firsts', teams: 'Teams', sets: 'Sets',
}

export interface Milestone {
  /** Saved in players' browsers once claimed, so never change one that has shipped. */
  id: string
  group: MilestoneGroup
  name: string
  detail: string
  need: number
  /** How far along the collection is. Can be above `need`. */
  have: (owned: Collection) => number
  reward: Reward
}

const countOwned = (cards: readonly Card[]) => (owned: Collection) => cards.filter((c) => owned[c.id]).length

/** Collect 10, 20, ... cards, then all of them. */
const LADDER: [number, Reward][] = [
  [10, { coins: 150 }],
  [20, { coins: 250 }],
  [30, { coins: 400 }],
  [40, { coins: 600 }],
  [50, { highStakes: 1 }],
  [60, { highStakes: 1 }],
  [CARDS.length, { highStakes: 3 }],
]

const FIRSTS: [Rarity, Reward][] = [
  ['epic', { coins: 200 }],
  ['legendary', { coins: 500 }],
  ['boss', { highStakes: 1 }],
]

/** Reward for finishing one rarity row of a set. */
const ROW_REWARD: Record<Rarity, Reward> = {
  common: { coins: 200 },
  uncommon: { coins: 300 },
  rare: { coins: 500 },
  epic: { highStakes: 1 },
  legendary: { highStakes: 1 },
  boss: { highStakes: 1 },
}

const isBoss = (p: Player) => CARDS.some((c) => c.player === p && c.rarity === 'boss')

/**
 * Collect every player on a team, in any edition. A team with a Boss gets two milestones:
 * its roster without the Boss, and the full roster with the Boss as the harder goal.
 */
function teamMilestones(team: TeamId): Milestone[] {
  const everyone = PLAYERS.filter((p) => p.team === team)
  const roster = everyone.filter((p) => !isBoss(p))
  const { place, name } = TEAMS[team]
  const count = (players: readonly Player[]) => (owned: Collection) =>
    players.filter((p) => CARDS.some((c) => c.player === p && owned[c.id])).length
  const withoutBoss: Milestone = {
    // Teams with no Boss keep the plain id: it's the same goal they always had.
    id: roster.length === everyone.length ? `team-${team}` : `team-${team}-roster`,
    group: 'teams',
    name: `${place} ${name}`,
    detail: roster.length === everyone.length ? `Every ${name} player` : `Every ${name} player except their Boss`,
    need: roster.length,
    have: count(roster),
    reward: { highStakes: 1 },
  }
  if (roster.length === everyone.length) return [withoutBoss]
  return [withoutBoss, {
    id: `team-${team}`, // shipped before the roster milestone, when it was the only one
    group: 'teams',
    name: `${place} ${name} + Boss`,
    detail: `Every ${name} player, their Boss included`,
    need: everyone.length,
    have: count(everyone),
    reward: { highStakes: 1 },
  }]
}

export const MILESTONES: readonly Milestone[] = [
  ...LADDER.map(([n, reward]): Milestone => ({
    id: n === CARDS.length ? 'cards-all' : `cards-${n}`,
    group: 'collector',
    name: n === CARDS.length ? 'Complete collection' : `${n} cards`,
    detail: n === CARDS.length ? `Every one of the ${n} cards` : `Collect ${n} different cards`,
    need: n,
    have: countOwned(CARDS),
    reward,
  })),

  ...FIRSTS.map(([rarity, reward]): Milestone => ({
    id: `first-${rarity}`,
    group: 'firsts',
    name: `First ${RARITY_INFO[rarity].label}`,
    detail: `Pull your first ${RARITY_INFO[rarity].label} card`,
    need: 1,
    have: countOwned(CARDS.filter((c) => c.rarity === rarity)),
    reward,
  })),

  ...(Object.keys(TEAMS) as TeamId[]).flatMap(teamMilestones),

  ...SET_IDS.flatMap((set): Milestone[] => {
    const inSet = CARDS.filter((c) => c.set === set)
    return [
      ...RARITIES.map((rarity): Milestone => {
        const row = inSet.filter((c) => c.rarity === rarity)
        return {
          id: `set-${set}-${rarity}`,
          group: 'sets',
          name: `${SETS[set].name}: ${RARITY_INFO[rarity].label}`,
          detail: `All ${row.length} ${RARITY_INFO[rarity].label} cards in ${SETS[set].name}`,
          need: row.length,
          have: countOwned(row),
          reward: ROW_REWARD[rarity],
        }
      }),
      {
        id: `set-${set}`,
        group: 'sets',
        name: `${SETS[set].name} complete`,
        detail: `Every card in ${SETS[set].name}`,
        need: inSet.length,
        have: countOwned(inSet),
        reward: { highStakes: 2 },
      },
    ]
  }),
]

export const MILESTONES_BY_ID: ReadonlyMap<string, Milestone> = new Map(MILESTONES.map((m) => [m.id, m]))

export const isReached = (m: Milestone, owned: Collection) => m.have(owned) >= m.need
