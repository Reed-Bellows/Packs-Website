import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { RARITY_INFO, type Card } from '../data/cards'
import { bodyOf, formatHeight, POSITION_STATS, type Position } from '../data/players'
import { SETS } from '../data/sets'
import { TEAMS } from '../data/teams'
import { sound } from '../lib/sound'
import { PlayerCard, TeamMark, Tilt } from './PlayerCard'

const POSITION_NAMES: Record<Position, string> = {
  QB: 'Quarterback', RB: 'Running back', WR: 'Wide receiver', TE: 'Tight end', OL: 'Offensive line',
  DL: 'Defensive line', LB: 'Linebacker', CB: 'Cornerback', S: 'Safety', K: 'Kicker',
}

const STAT_NAMES: Record<string, string> = {
  THR: 'Throw power', ACC: 'Accuracy', SPD: 'Speed', AWR: 'Awareness', AGI: 'Agility', STR: 'Strength',
  CAT: 'Catching', RTE: 'Route running', BLK: 'Blocking', RSH: 'Pass rush', TKL: 'Tackling', COV: 'Coverage', PWR: 'Kick power',
}

/** One card, full screen. Tap it to turn it over for the player's details and stats. */
export function CardViewer({ card, onClose }: { card: Card; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [back, setBack] = useState(false)
  const { player } = card

  const cardButton = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    const el = dialog.current
    // Whatever opened the viewer gets focus back afterwards, without moving the page.
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null
    el?.showModal()
    cardButton.current?.focus({ preventScroll: true })
    return () => {
      el?.close()
      opener?.focus({ preventScroll: true })
    }
  }, [])

  const turn = () => { setBack((b) => !b); sound.flip() }

  return (
    <dialog
      ref={dialog}
      className="card-viewer"
      aria-label={`${player.first} ${player.last}`}
      onCancel={(e) => { e.preventDefault(); onClose() }}
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <button type="button" className="card-viewer-close btn-quiet" onClick={onClose}>Close</button>
      <button
        type="button"
        className="card-viewer-card"
        ref={cardButton}
        aria-label={back ? 'Turn the card to the front' : 'Turn the card over for stats'}
        onClick={turn}
      >
        <div className="card-viewer-flip" data-back={back || undefined}>
          <div className="flip-front"><Tilt><PlayerCard card={card} /></Tilt></div>
          <div className="flip-back"><CardDetails card={card} /></div>
        </div>
      </button>
      <p className="card-viewer-hint">Tap the card to {back ? 'turn it back' : 'see the back'}</p>
    </dialog>
  )
}

/** The back of a card: who the player is, their build and every stat. */
function CardDetails({ card }: { card: Card }) {
  const { player, rarity } = card
  const team = TEAMS[player.team]
  const info = RARITY_INFO[rarity]
  const { height, weight } = bodyOf(player)
  const style = { '--rarity': info.color, '--team': team.primary, '--team2': team.secondary } as CSSProperties

  return (
    <div className={`card card-${rarity} card-details`} data-set={card.set} style={style}>
      <div className="card-frame">
        <div className="details-head">
          <TeamMark team={team} className="details-mark" />
          <div>
            <span className="details-team">{team.place} {team.name}</span>
            <span className="details-name display">{player.first} {player.last}</span>
            <span className="details-sub">#{player.number} · {POSITION_NAMES[player.position]}</span>
          </div>
        </div>
        <dl className="details-facts">
          <div><dt>Overall</dt><dd className="display">{card.overall}</dd></div>
          <div><dt>Height</dt><dd className="display">{formatHeight(height)}</dd></div>
          <div><dt>Weight</dt><dd className="display">{weight} lb</dd></div>
        </dl>
        <ul className="details-stats">
          {POSITION_STATS[player.position].map((label, i) => (
            <li key={label}>
              <span>{STAT_NAMES[label] ?? label}</span>
              <b className="display">{card.stats[i]}</b>
              <i style={{ '--value': `${card.stats[i]}%` } as CSSProperties} />
            </li>
          ))}
        </ul>
        <p className="details-style">Play style: <b>{player.style}</b></p>
        <div className="card-foot details-foot">
          <span>{info.label}</span>
          <span>{card.edition} · {SETS[card.set].name}</span>
        </div>
      </div>
    </div>
  )
}
