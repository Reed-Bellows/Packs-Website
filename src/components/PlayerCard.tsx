import { useRef, type CSSProperties, type PointerEvent, type ReactNode } from 'react'
import { RARITY_INFO, rarityRank, type Card } from '../data/cards'
import { POSITION_STATS } from '../data/players'
import { SETS, type SetId } from '../data/sets'
import { TEAMS, type Team } from '../data/teams'
import { PlayerArt } from './PlayerArt'

export function TeamMark({ team, className }: { team: Team; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <path d={team.mark} fill="currentColor" fillRule="evenodd" />
    </svg>
  )
}

/** Tilts toward the pointer and exposes its position to the foil layers via CSS variables. */
export function Tilt({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null)

  const move = (e: PointerEvent) => {
    const el = ref.current
    if (!el || e.pointerType === 'touch') return
    const box = el.getBoundingClientRect()
    const x = Math.min(1, Math.max(0, (e.clientX - box.left) / box.width))
    const y = Math.min(1, Math.max(0, (e.clientY - box.top) / box.height))
    el.style.setProperty('--ry', `${(x - 0.5) * 22}deg`)
    el.style.setProperty('--rx', `${(0.5 - y) * 18}deg`)
    el.style.setProperty('--px', `${x * 100}%`)
    el.style.setProperty('--py', `${y * 100}%`)
    el.dataset.active = 'true'
  }
  const leave = () => {
    const el = ref.current
    if (!el) return
    for (const v of ['--rx', '--ry', '--px', '--py']) el.style.removeProperty(v)
    delete el.dataset.active
  }

  return (
    <div className="tilt" onPointerMove={move} onPointerLeave={leave}>
      <div className="tilt-inner" ref={ref}>{children}</div>
    </div>
  )
}

export function PlayerCard({ card }: { card: Card }) {
  const { player, rarity } = card
  const team = TEAMS[player.team]
  const info = RARITY_INFO[rarity]
  const labels = POSITION_STATS[player.position]
  const style = { '--rarity': info.color, '--team': team.primary, '--team2': team.secondary } as CSSProperties

  return (
    <article
      className={`card card-${rarity}`}
      data-set={card.set}
      style={style}
      aria-label={`${player.first} ${player.last}, ${player.position}, ${team.place} ${team.name}, ${card.overall} overall, ${info.label} ${card.edition}, ${SETS[card.set].name} set`}
    >
      <div className="card-frame" aria-hidden="true">
        <div className="card-art">
          {rarityRank(rarity) >= 3 && <div className="card-rays" />}
          <TeamMark team={team} className="card-ghost" />
          <div className="card-player"><PlayerArt player={player} /></div>
        </div>
        {rarityRank(rarity) >= 2 && <div className="card-foil" />}
        <div className="card-rating display">
          <b>{card.overall}</b>
          <span>{player.position}</span>
        </div>
        <TeamMark team={team} className="card-mark" />
        <div className="card-plate">
          <span className="card-first">{player.first}<span className="card-team">{team.name}</span></span>
          <span className="card-last display" style={{ '--len': Math.max(9, player.last.length) } as CSSProperties}>
            {player.last}
          </span>
          <div className="card-stats">
            {labels.map((label, i) => (
              <span key={label}><b className="display">{card.stats[i]}</b>{label}</span>
            ))}
          </div>
          <div className="card-foot">
            <span>{info.label}</span>
            <span>{card.edition}</span>
          </div>
        </div>
        <div className="card-glare" />
      </div>
    </article>
  )
}

export function CardBack({ set }: { set: SetId }) {
  return (
    <div className="card card-back" data-set={set} aria-hidden="true">
      <div className="card-back-inner display">
        <span>4<i>&amp;</i>F</span>
      </div>
    </div>
  )
}
