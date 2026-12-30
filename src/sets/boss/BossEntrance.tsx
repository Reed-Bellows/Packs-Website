import { type CSSProperties } from 'react'
import { PlayerArt } from '../../components/PlayerArt'
import { TeamMark } from '../../components/PlayerCard'
import { RARITY_INFO } from '../../data/cards'
import { TEAMS } from '../../data/teams'
import { sound } from '../../lib/sound'
import { useBigPull, type BigPullProps } from '../useBigPull'

// Milliseconds. The CSS reads the same numbers through --at, so picture and sound stay together.
const BEATS = [150, 650, 1100, 1500]
const STRIPES = 400
const RISE = 1750
const OVERALL = 2500
const NAME = 3150
const FLASH = 3900
const FLIP_AT = 4050
const END_AT = 4600

const CUES = [
  ...BEATS.map((ms) => [ms, sound.heartbeat] as const),
  [STRIPES, sound.siren],
  [RISE, sound.floodlight],
  [OVERALL, sound.slam],
  [NAME, sound.slam],
  [FLASH, sound.roar],
] as const

const at = (ms: number) => ({ '--at': `${ms}ms` }) as CSSProperties

/** Boss, from any set: warning stripes, the ground shakes, and the player rises in red light. */
export function BossEntrance({ card, onFlip, onDone }: BigPullProps) {
  const team = TEAMS[card.player.team]
  const skip = useBigPull({ flipAt: FLIP_AT, endAt: END_AT, onFlip, onDone, cues: CUES })
  const warning = Array.from({ length: 8 }, () => 'Boss incoming').join(' · ')

  return (
    <div className="walkout boss-entrance" onClick={skip} style={{ '--rarity': RARITY_INFO[card.rarity].color } as CSSProperties}>
      <div className="walkout-scene boss-scene" style={at(FLASH)}>
        {BEATS.map((ms) => <div key={ms} className="boss-beat" style={at(ms)} />)}
        <div className="boss-stripe boss-stripe-top display" style={at(STRIPES)}><span>{warning}</span></div>
        <div className="boss-stripe boss-stripe-bottom display" style={at(STRIPES)}><span>{warning}</span></div>
        <p className="boss-overall display" style={at(OVERALL)}>{card.overall}<small>{card.player.position}</small></p>
        <div className="boss-player" style={at(RISE)}><PlayerArt player={card.player} /></div>
        <div className="boss-name display" style={at(NAME)}>
          <TeamMark team={team} className="walkout-mark" />
          <span><small>{card.player.first}</small>{card.player.last}</span>
        </div>
        <span className="walkout-skip">Tap to skip</span>
      </div>
      <div className="walkout-flash boss-flash" style={at(FLASH)} />
    </div>
  )
}
