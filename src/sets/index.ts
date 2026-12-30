import type { ComponentType } from 'react'
import { isBigPull, type BigRarity, type Card } from '../data/cards'
import type { SetId } from '../data/sets'
import type { BigPullProps } from './useBigPull'
import { BossEntrance } from './boss/BossEntrance'
import { DeepFreeze } from './frozenField/DeepFreeze'
import { Whiteout } from './frozenField/Whiteout'
import { Overcharge } from './seriesOne/Overcharge'
import { StadiumWalkout } from './seriesOne/StadiumWalkout'

/** To add a set: add it to data/sets.ts, give it cards, then list its two animations here. */
export const SET_ANIMATIONS: Record<SetId, Record<BigRarity, ComponentType<BigPullProps>>> = {
  'series-one': { epic: Overcharge, legendary: StadiumWalkout },
  'frozen-field': { epic: DeepFreeze, legendary: Whiteout },
}

/** The full-screen animation a card gets when it's flipped, if any. Bosses share one. */
export function animationFor(card: Card): ComponentType<BigPullProps> | undefined {
  if (card.rarity === 'boss') return BossEntrance
  return isBigPull(card.rarity) ? SET_ANIMATIONS[card.set][card.rarity] : undefined
}
