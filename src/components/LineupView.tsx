import { useState } from 'react'
import type { Card } from '../data/cards'
import type { Save } from '../game/economy'
import {
  cardIn, CHEMISTRY_WEIGHT, eligibleCards, LINEUP_SLOTS, rateLineup, setSlot, type LineupSlot, type Side, type SlotId,
} from '../game/lineup'
import { teamRatings } from '../game/match'
import { sound } from '../lib/sound'
import { Modal } from './Modal'
import { PlayerCard, TeamMark } from './PlayerCard'

interface Props {
  save: Save
  onSetSlot: (id: SlotId, card: Card | null) => void
  onPickBest: () => void
  onOpenPacks: () => void
}

const nameOf = ({ player }: Card) => `${player.first} ${player.last}`
const SIDES: [Side, string][] = [['offense', 'Offense'], ['defense', 'Defense'], ['special', 'Special teams']]
/** Chemistry as rating points, to one decimal: +0.3, +1, +1.7. */
const points = (chem: number) => {
  const n = Math.round(chem * CHEMISTRY_WEIGHT * 10) / 10
  return n > 0 ? `+${n}` : `${n}`
}

export function LineupView({ save, onSetSlot, onPickBest, onOpenPacks }: Props) {
  const { owned, lineup } = save
  const [picking, setPicking] = useState<LineupSlot | null>(null)
  const team = rateLineup(lineup)
  const ratings = teamRatings(lineup)
  const empty = LINEUP_SLOTS.length - team.filled
  const hasCards = LINEUP_SLOTS.some((s) => eligibleCards(owned, s).length > 0)

  const slotButton = (slot: LineupSlot) => {
    const card = cardIn(lineup, slot.id)
    return (
      <li key={slot.id}>
        <button
          type="button"
          className="lineup-slot"
          aria-label={card ? `${slot.label}: ${nameOf(card)}, ${card.overall} overall. Change` : `Add a ${slot.name}`}
          onClick={() => setPicking(slot)}
        >
          {card ? <PlayerCard card={card} /> : (
            <span className="lineup-empty display" aria-hidden="true">{slot.label}<small>Add</small></span>
          )}
        </button>
      </li>
    )
  }

  return (
    <section className="mx-auto w-full max-w-7xl px-4 pt-4 pb-16 sm:px-8">
      <h2 className="display mb-4 text-5xl">Your lineup</h2>
      <div className="lineup">
        <div className="lineup-field">
          {SIDES.map(([side, title]) => (
            <div key={side}>
              <h3 className="display mb-2 text-2xl">{title}</h3>
              <ul className="lineup-row">{LINEUP_SLOTS.filter((s) => s.side === side).map(slotButton)}</ul>
            </div>
          ))}
        </div>

        <aside className="lineup-panel" aria-label="Team rating">
          <h3 className="display text-2xl">Team rating</h3>
          <div aria-live="polite">
            {team.rating !== null ? (
              <>
                <p key={team.rating} className="lineup-rating display">{team.rating}</p>
                <p>{Math.round(team.average)} average{team.chemistry > 0 && `, ${points(team.chemistry)} chemistry`}</p>
                {ratings && (
                  <dl className="lineup-units">
                    <div><dt>Passing</dt><dd className="display">{ratings.passing}</dd></div>
                    <div><dt>Rushing</dt><dd className="display">{ratings.rushing}</dd></div>
                    <div><dt>Defense</dt><dd className="display">{ratings.defense}</dd></div>
                    <div><dt>Special teams</dt><dd className="display">{ratings.specialTeams}</dd></div>
                  </dl>
                )}
              </>
            ) : (
              <>
                <p className="lineup-rating display" data-pending>{team.filled}/{LINEUP_SLOTS.length}</p>
                <p>Fill {empty} more {empty === 1 ? 'spot' : 'spots'} to get your rating</p>
              </>
            )}
          </div>

          <h4 className="mt-2 font-semibold">Chemistry {points(team.chemistry)}</h4>
          {team.links.length + team.nearly.length > 0 && (
            <ul className="lineup-links">
              {team.links.map((l) => (
                <li key={l.name}>
                  {l.team && <TeamMark team={l.team} className="h-5 w-5" />}
                  <span>{l.count} {l.team ? l.name : `${l.name} players`}</span>
                  <b>{points(l.bonus)}</b>
                </li>
              ))}
              {team.nearly.map((l) => (
                <li key={l.name} className="text-chalk/75">
                  {l.team && <TeamMark team={l.team} className="h-5 w-5" />}
                  <span>{l.count} {l.name}</span>
                  <span className="ml-auto text-sm">1 more for {points(1)}</span>
                </li>
              ))}
            </ul>
          )}
          <p className="text-sm text-chalk/75">
            Overalls matter most. Three players from the same team, or with the same play style, add a small {points(1)}, and each one after that adds another.
          </p>
          {hasCards
            ? <button type="button" className="btn" onClick={() => { onPickBest(); sound.flip() }}>Pick my best team</button>
            : <button type="button" className="btn" onClick={onOpenPacks}>Open packs</button>}
        </aside>
      </div>

      {picking && (
        <Picker
          slot={picking}
          save={save}
          onPick={(card) => { onSetSlot(picking.id, card); sound.flip(); setPicking(null) }}
          onOpenPacks={onOpenPacks}
          onClose={() => setPicking(null)}
        />
      )}
    </section>
  )
}

interface PickerProps {
  slot: LineupSlot
  save: Save
  onPick: (card: Card | null) => void
  onOpenPacks: () => void
  onClose: () => void
}

function Picker({ slot, save: { owned, lineup }, onPick, onOpenPacks, onClose }: PickerProps) {
  const cards = eligibleCards(owned, slot)
  const current = lineup[slot.id]
  const without = rateLineup(setSlot(lineup, slot.id, null)).chemistry
  const inUse = new Set(LINEUP_SLOTS.filter((s) => s.id !== slot.id).map((s) => cardIn(lineup, s.id)?.player.id))

  return (
    <Modal label={`Choose a ${slot.name}`} wide onClose={onClose}>
      <h2 className="display text-4xl">Choose a {slot.name}</h2>
      {cards.length === 0 ? (
        <>
          <p>You don’t have a {slot.name} yet. Open packs to find one.</p>
          <button type="button" className="btn" onClick={onOpenPacks}>Open packs</button>
        </>
      ) : (
        <ul className="picker">
          {cards.map((card) => {
            const other = inUse.has(card.player.id)
            const gain = rateLineup(setSlot(lineup, slot.id, card)).chemistry - without
            const note = card.id === current ? 'In this spot' : other ? 'In another spot' : gain > 0 ? `${points(gain)} chemistry` : card.player.style
            return (
              <li key={card.id}>
                <button type="button" className="lineup-slot" aria-label={`${nameOf(card)}, ${card.overall} overall, ${card.edition}. ${note}`} onClick={() => onPick(card)}>
                  <PlayerCard card={card} />
                </button>
                <span className={gain > 0 && !other && card.id !== current ? 'text-flag' : 'text-chalk/75'} aria-hidden="true">{note}</span>
              </li>
            )
          })}
        </ul>
      )}
      <div className="flex gap-3">
        {current && <button type="button" className="btn-small" onClick={() => onPick(null)}>Remove player</button>}
        <button type="button" className="btn-small" onClick={onClose}>Cancel</button>
      </div>
    </Modal>
  )
}
