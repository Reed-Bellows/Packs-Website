import type { ComponentType } from 'react'
import { isBigPull, type BigRarity, type Card } from '../data/cards'
import type { SetId } from '../data/sets'
import type { BigPullProps } from './useBigPull'
import { DeepFreeze } from './frozenField/DeepFreeze'
import { SpecialDelivery } from './frozenField/SpecialDelivery'
import { Whiteout } from './frozenField/Whiteout'
import { Eruption } from './molten/Eruption'
import { HeatWave } from './molten/HeatWave'
import { TheForge } from './molten/TheForge'
import { Overcharge } from './seriesOne/Overcharge'
import { StadiumWalkout } from './seriesOne/StadiumWalkout'
import { Thunderstrike } from './seriesOne/Thunderstrike'

/** To add a set: add it to data/sets.ts, give it cards, then list its three animations here. */
export const SET_ANIMATIONS: Record<SetId, Record<BigRarity, ComponentType<BigPullProps>>> = {
  'series-one': { epic: Overcharge, legendary: StadiumWalkout, boss: Thunderstrike },
  'frozen-field': { epic: DeepFreeze, legendary: Whiteout, boss: SpecialDelivery },
  molten: { epic: HeatWave, legendary: Eruption, boss: TheForge },
}

/** The full-screen animation a card gets when it's flipped, if any. */
export function animationFor(card: Card): ComponentType<BigPullProps> | undefined {
  return isBigPull(card.rarity) ? SET_ANIMATIONS[card.set][card.rarity] : undefined
}
