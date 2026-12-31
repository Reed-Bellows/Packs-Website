import type { ComponentType } from 'react'
import { isBigPull, type BigRarity, type Card } from '../data/cards'
import type { SetId } from '../data/sets'
import type { BigPullProps } from './useBigPull'
import { DeepFreeze } from './frozenField/DeepFreeze'
import { SpecialDelivery } from './frozenField/SpecialDelivery'
import { Whiteout } from './frozenField/Whiteout'
import { BossEntrance } from './seriesOne/BossEntrance'
import { Overcharge } from './seriesOne/Overcharge'
import { StadiumWalkout } from './seriesOne/StadiumWalkout'

/** To add a set: add it to data/sets.ts, give it cards, then list its three animations here. */
export const SET_ANIMATIONS: Record<SetId, Record<BigRarity, ComponentType<BigPullProps>>> = {
  'series-one': { epic: Overcharge, legendary: StadiumWalkout, boss: BossEntrance },
  'frozen-field': { epic: DeepFreeze, legendary: Whiteout, boss: SpecialDelivery },
  // Borrowing Series One's animations until Molten's own are built.
  molten: { epic: Overcharge, legendary: StadiumWalkout, boss: BossEntrance },
}

/** The full-screen animation a card gets when it's flipped, if any. */
export function animationFor(card: Card): ComponentType<BigPullProps> | undefined {
  return isBigPull(card.rarity) ? SET_ANIMATIONS[card.set][card.rarity] : undefined
}
