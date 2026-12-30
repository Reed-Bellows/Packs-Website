import { useId } from 'react'
import type { Player, Position } from '../data/players'
import { TEAMS } from '../data/teams'

const HEAVY_CAGE: readonly Position[] = ['OL', 'DL', 'LB', 'TE']

/** Helmet-and-jersey bust drawn in team colours, so there are no photos or likenesses. */
export function PlayerArt({ player }: { player: Player }) {
  const id = useId()
  const team = TEAMS[player.team]
  const heavy = HEAVY_CAGE.includes(player.position)

  return (
    <svg viewBox="0 0 200 220" className="block h-full w-full" aria-hidden="true">
      <defs>
        <linearGradient id={`${id}l`} x1="0" y1="0" x2="1" y2="0.3">
          <stop offset="0" stopColor="#fff" stopOpacity="0.38" />
          <stop offset="0.38" stopColor="#fff" stopOpacity="0" />
          <stop offset="0.6" stopColor="#000" stopOpacity="0" />
          <stop offset="1" stopColor="#000" stopOpacity="0.55" />
        </linearGradient>
        <linearGradient id={`${id}v`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#fff" stopOpacity="0.75" />
          <stop offset="0.35" stopColor={team.secondary} stopOpacity="0.55" />
          <stop offset="1" stopColor="#000" stopOpacity="0.5" />
        </linearGradient>
        <path id={`${id}s`} d="M4 222C6 176 34 152 72 143h56c38 9 66 33 68 79z" />
        <path id={`${id}h`} d="M100 18C62 18 45 46 45 82c0 24 5 42 15 56h80c10-14 15-32 15-56 0-36-17-64-55-64z" />
      </defs>

      <path d="M74 122h52l6 32c-16 14-48 14-64 0z" fill="#10130f" />
      <use href={`#${id}s`} fill={team.primary} />
      <path d="M22 176c10-13 25-21 42-27l4 10c-17 5-31 13-41 25zM178 176c-10-13-25-21-42-27l-4 10c17 5 31 13 41 25z" fill={team.secondary} />
      <path d="M70 144c12 20 48 20 60 0l-8-1c-9 11-35 11-44 0z" fill={team.secondary} />
      <use href={`#${id}s`} fill={`url(#${id}l)`} />
      <text x="100" y="201" textAnchor="middle" className="display" fontSize="42" fill={team.secondary} stroke="#0008" strokeWidth="1.500" paintOrder="stroke">
        {player.number}
      </text>

      <use href={`#${id}h`} fill={team.primary} />
      <path d="M91 18.500h18L107 72H93z" fill={team.secondary} />
      <path d="M58 86c4-15 18-18 42-18s38 3 42 18l-5 42c-12 14-62 14-74 0z" fill="#0b0e0c" />
      <path d="M61 86c4-11 17-14 39-14s35 3 39 14l-3 17c-22-6-50-6-72 0z" fill={`url(#${id}v)`} />
      <use href={`#${id}h`} fill={`url(#${id}l)`} />

      <g fill="none" stroke={team.secondary} strokeWidth="4.500" strokeLinecap="round" strokeLinejoin="round">
        <path d="M54 104c26 8 66 8 92 0M58 120c24 10 60 10 84 0M66 137c18 9 50 9 68 0" />
        <path d="M54 104l12 33M146 104l-12 33" />
        {heavy ? <path d="M84 109v33M100 110v34M116 109v33" /> : <path d="M100 110v34" />}
      </g>
    </svg>
  )
}
