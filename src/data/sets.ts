/**
 * A set is a themed group of cards. Packs mix cards from every set; the set decides
 * how a card's big-pull animation looks (see src/sets/index.ts).
 */
export const SETS = {
  'series-one': { name: 'Series One' },
} as const satisfies Record<string, { name: string }>

export type SetId = keyof typeof SETS
