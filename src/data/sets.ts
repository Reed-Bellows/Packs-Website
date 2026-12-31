/**
 * A set is a themed group of cards. Packs mix cards from every set; the set decides
 * how a card's big-pull animation looks (see src/sets/index.ts).
 */
export const SETS = {
  'series-one': { name: 'Series One', baseEdition: 'Base' },
  'frozen-field': { name: 'Frozen Field', baseEdition: 'Frozen Field' },
  molten: { name: 'Molten', baseEdition: 'Molten' },
} as const satisfies Record<string, { name: string; baseEdition: string }>

export type SetId = keyof typeof SETS
export const SET_IDS = Object.keys(SETS) as SetId[]
