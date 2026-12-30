import type { ComponentType } from 'react'
import type { BigRarity } from '../data/cards'
import type { SetId } from '../data/sets'
import type { BigPullProps } from './useBigPull'
import { DeepFreeze } from './frozenField/DeepFreeze'
import { Whiteout } from './frozenField/Whiteout'
import { Overcharge } from './seriesOne/Overcharge'
import { StadiumWalkout } from './seriesOne/StadiumWalkout'

/** To add a set: add it to data/sets.ts, give it cards, then list its two animations here. */
export const SET_ANIMATIONS: Record<SetId, Record<BigRarity, ComponentType<BigPullProps>>> = {
  'series-one': { epic: Overcharge, legendary: StadiumWalkout },
  'frozen-field': { epic: DeepFreeze, legendary: Whiteout },
}
