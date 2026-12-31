import type { Reward } from './milestones'
import type { Level } from './opponents'

export const ROUND_NAMES = ['Quarterfinal', 'Semifinal', 'Championship'] as const

export interface PlayoffInfo {
  /** Coins to enter. Rises with the difficulty. */
  fee: number
  /** The overall the computer aims for in each round's opponent, rising every round. */
  targets: readonly [number, number, number]
  /** For winning the championship. */
  prize: Reward
}

export const PLAYOFFS: Record<Level, PlayoffInfo> = {
  rookie: { fee: 50, targets: [66, 70, 74], prize: { coins: 250 } },
  pro: { fee: 150, targets: [75, 79, 83], prize: { coins: 500 } },
  'all-pro': { fee: 300, targets: [84, 88, 91], prize: { highStakes: 1 } },
  legend: { fee: 500, targets: [92, 95, 98], prize: { highStakes: 2 } },
}
