import { CARDS, CARDS_BY_ID, type Card } from '../data/cards'
import type { Position } from '../data/players'
import { TEAMS, type Team } from '../data/teams'
import type { Collection } from './economy'

export type Side = 'offense' | 'defense' | 'special'
interface SlotInfo { id: string; label: string; name: string; side: Side; positions: readonly Position[] }

export const LINEUP_SLOTS = [
  { id: 'qb', label: 'QB', name: 'quarterback', side: 'offense', positions: ['QB'] },
  { id: 'rb', label: 'RB', name: 'running back', side: 'offense', positions: ['RB'] },
  { id: 'wr1', label: 'WR', name: 'wide receiver', side: 'offense', positions: ['WR'] },
  { id: 'wr2', label: 'WR', name: 'wide receiver', side: 'offense', positions: ['WR'] },
  { id: 'te', label: 'TE', name: 'tight end', side: 'offense', positions: ['TE'] },
  { id: 'ol', label: 'OL', name: 'offensive lineman', side: 'offense', positions: ['OL'] },
  { id: 'dl', label: 'DL', name: 'defensive lineman', side: 'defense', positions: ['DL'] },
  { id: 'lb', label: 'LB', name: 'linebacker', side: 'defense', positions: ['LB'] },
  { id: 'db', label: 'DB', name: 'defensive back', side: 'defense', positions: ['CB', 'S'] },
  { id: 'k', label: 'K', name: 'kicker', side: 'special', positions: ['K'] },
] as const satisfies readonly SlotInfo[]

export type LineupSlot = (typeof LINEUP_SLOTS)[number]
export type SlotId = LineupSlot['id']
/** Slot -> card id. Empty slots are left out. */
export type Lineup = Partial<Record<SlotId, string>>

/** Players who must share a team or play style before it's worth a chemistry point. Each one after adds another. */
export const CHEMISTRY_GROUP = 3
/**
 * Rating points per chemistry point. Kept small so overalls decide a team: a point of chemistry is
 * worth about as much as one player being 5 overall better.
 */
export const CHEMISTRY_WEIGHT = 0.5

const fits = (slot: SlotInfo, card: Card) => slot.positions.includes(card.player.position)
export const cardIn = (lineup: Lineup, id: SlotId): Card | undefined => CARDS_BY_ID.get(lineup[id] ?? '')

/** Owned cards that can play a slot, best first. */
export const eligibleCards = (owned: Collection, slot: LineupSlot): Card[] =>
  CARDS.filter((c) => owned[c.id] && fits(slot, c)).sort((a, b) => b.overall - a.overall)

/**
 * Puts a card in a slot, or clears it. A player can only be in one slot, even with several
 * versions of their card, so if they're already playing elsewhere the two slots swap.
 */
export function setSlot(lineup: Lineup, id: SlotId, card: Card | null): Lineup {
  const next: Lineup = { ...lineup }
  const leaving = cardIn(lineup, id)
  delete next[id]
  if (!card) return next
  for (const other of LINEUP_SLOTS) {
    if (other.id === id || cardIn(next, other.id)?.player.id !== card.player.id) continue
    delete next[other.id]
    if (leaving && leaving.player.id !== card.player.id && fits(other, leaving)) next[other.id] = leaving.id
  }
  next[id] = card.id
  return next
}

/** Drops anything invalid from saved data: unknown or unowned cards, wrong positions, repeats. */
export function cleanLineup(saved: Record<string, unknown>, owned: Collection): Lineup {
  const lineup: Lineup = {}
  const used = new Set<string>()
  for (const slot of LINEUP_SLOTS) {
    const id = saved[slot.id]
    const card = typeof id === 'string' ? CARDS_BY_ID.get(id) : undefined
    if (!card || !owned[card.id] || !fits(slot, card) || used.has(card.player.id)) continue
    used.add(card.player.id)
    lineup[slot.id] = card.id
  }
  return lineup
}

/** A group of players who share a team or play style. */
export interface Link { name: string; team?: Team; count: number; bonus: number }
export interface TeamRating {
  filled: number
  /** Average overall of the filled slots. */
  average: number
  /** Groups big enough to earn a bonus. */
  links: Link[]
  /** Teams one player short of a bonus. */
  nearly: Link[]
  /** Chemistry points. */
  chemistry: number
  /** What the chemistry adds to the rating: chemistry points times CHEMISTRY_WEIGHT. */
  bonus: number
  /** Null until every slot is filled. */
  rating: number | null
}

export function rateLineup(lineup: Lineup): TeamRating {
  const cards = LINEUP_SLOTS.map((s) => cardIn(lineup, s.id)).filter((c) => c !== undefined)
  const groups = new Map<string, Link>()
  const join = (key: string, name: string, team?: Team) => {
    const count = (groups.get(key)?.count ?? 0) + 1
    groups.set(key, { name, team, count, bonus: Math.max(0, count - CHEMISTRY_GROUP + 1) })
  }
  for (const { player } of cards) {
    const team = TEAMS[player.team]
    join(`team:${team.id}`, team.name, team)
    join(`style:${player.style}`, player.style)
  }
  const all = [...groups.values()]
  const links = all.filter((l) => l.bonus > 0).sort((a, b) => b.bonus - a.bonus)
  const nearly = all.filter((l) => l.team && l.count === CHEMISTRY_GROUP - 1)
  const chemistry = links.reduce((n, l) => n + l.bonus, 0)
  const bonus = chemistry * CHEMISTRY_WEIGHT
  const average = cards.length ? cards.reduce((n, c) => n + c.overall, 0) / cards.length : 0
  const full = cards.length === LINEUP_SLOTS.length
  return {
    filled: cards.length, average, links, nearly, chemistry, bonus,
    rating: full ? Math.min(99, Math.round(average + bonus)) : null,
  }
}

/**
 * How lineups are compared: the rating as it's shown first, then the players' overalls, so
 * chemistry that doesn't change the shown rating never costs a better player his spot.
 * Empty slots count as zero while a lineup is being filled in.
 */
export function lineupScore(lineup: Lineup): number {
  const { filled, average, bonus } = rateLineup(lineup)
  const overalls = (filled * average) / LINEUP_SLOTS.length
  return Math.round(overalls + bonus) * 1000 + overalls
}
const score = lineupScore

/**
 * The best lineup the owned cards can make. Starts once from the highest overalls and once
 * leaning toward each team, since a bonus needs several teammates and swapping one player at a
 * time wouldn't find it. Each start is then improved by swaps, and the best result wins.
 */
export function bestLineup(owned: Collection): Lineup {
  const options = LINEUP_SLOTS.map((slot) => ({ slot, cards: eligibleCards(owned, slot) }))
  let best: Lineup = {}
  for (const favourite of [null, ...Object.keys(TEAMS)]) for (const lean of favourite ? [4, 8, 16] : [0]) {
    const value = (c: Card) => c.overall + (c.player.team === favourite ? lean : 0)
    let lineup: Lineup = {}
    const used = new Set<string>()
    for (const { slot, cards } of options) {
      const pick = cards.filter((c) => !used.has(c.player.id)).sort((a, b) => value(b) - value(a))[0]
      if (!pick) continue
      used.add(pick.player.id)
      lineup = { ...lineup, [slot.id]: pick.id }
    }
    for (let improved = true; improved;) {
      improved = false
      for (const { slot, cards } of options) for (const card of cards) {
        const next = setSlot(lineup, slot.id, card)
        if (score(next) > score(lineup) + 1e-9) {
          lineup = next
          improved = true
        }
      }
    }
    if (score(lineup) > score(best)) best = lineup
  }
  return best
}
