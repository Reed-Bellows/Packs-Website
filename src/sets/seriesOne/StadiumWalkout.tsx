import { type CSSProperties } from 'react'
import { PlayerArt } from '../../components/PlayerArt'
import { TeamMark } from '../../components/PlayerCard'
import { RARITY_INFO } from '../../data/cards'
import { TEAMS } from '../../data/teams'
import { sound } from '../../lib/sound'
import { useBigPull, type BigPullProps } from '../useBigPull'

// Milliseconds. The CSS reads the same numbers through --at, so picture and sound stay together.
const LIGHTS = [1150, 1400, 1650, 1900]
const WALK = 1750
const POSITION = 2150
const TEAM = 2850
const FLASH = 3700
const FLIP_AT = 3850
const END_AT = 4350

const CUES = [
  [120, sound.heartbeat],
  [720, sound.heartbeat],
  ...LIGHTS.map((ms) => [ms, sound.floodlight] as const),
  [POSITION, sound.slam],
  [TEAM, sound.slam],
  [FLASH, sound.roar],
] as const

const at = (ms: number) => ({ '--at': `${ms}ms` }) as CSSProperties

/** Legendary: the stadium goes black, floodlights slam on, and the player walks out of the tunnel. */
export function StadiumWalkout({ card, onFlip, onDone }: BigPullProps) {
  const team = TEAMS[card.player.team]
  const skip = useBigPull({ flipAt: FLIP_AT, endAt: END_AT, onFlip, onDone, cues: CUES })

  return (
    <div className="walkout" onClick={skip} style={{ '--rarity': RARITY_INFO[card.rarity].color } as CSSProperties}>
      <div className="walkout-scene" style={at(FLASH)}>
        <div className="walkout-pulse" />
        <svg className="walkout-tunnel" style={at(LIGHTS[0])} viewBox="0 0 400 300" aria-hidden="true">
          <defs>
            <radialGradient id="tunnel-glow" cx="0.5" cy="0.75" r="0.7">
              <stop offset="0" stopColor="#fff3c4" />
              <stop offset="0.45" stopColor="#d99a1c" stopOpacity="0.75" />
              <stop offset="1" stopColor="#2a1c04" stopOpacity="0" />
            </radialGradient>
          </defs>
          <path d="M20 300V150C20 60 90 10 200 10s180 50 180 140v150z" fill="#0d1a16" />
          <path d="M50 300V158c0-72 58-114 150-114s150 42 150 114v142z" fill="#142821" />
          <path d="M80 300V166c0-54 44-88 120-88s120 34 120 88v134z" fill="#060b09" />
          <path d="M80 300V166c0-54 44-88 120-88s120 34 120 88v134z" fill="url(#tunnel-glow)" />
        </svg>
        {LIGHTS.map((ms, i) => (
          <div key={ms} className={`floodlight floodlight-${i + 1}`} style={at(ms)}>
            <i className="floodlight-beam" />
            <i className="floodlight-lamps" />
          </div>
        ))}
        <p className="walkout-pos display" style={at(POSITION)}>{card.player.position}</p>
        <div className="walkout-player" style={at(WALK)}>
          <div className="walkout-step"><div className="walkout-shade"><PlayerArt player={card.player} /></div></div>
        </div>
        <div className="walkout-smoke" style={at(LIGHTS[0])}><i /><i /><i /></div>
        <div className="walkout-team display" style={at(TEAM)}>
          <TeamMark team={team} className="walkout-mark" />
          <span><small>{team.place}</small>{team.name}</span>
        </div>
        <span className="walkout-skip">Tap to skip</span>
      </div>
      <div className="walkout-flash" style={at(FLASH)} />
    </div>
  )
}
