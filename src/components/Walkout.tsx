import { motion } from 'motion/react'
import { useEffect, useState, type CSSProperties } from 'react'
import { RARITY_INFO, type Card } from '../data/cards'
import { TEAMS } from '../data/teams'
import { sound } from '../lib/sound'
import { TeamMark } from './PlayerCard'

const BEAT = 1150

/** The big-pull build-up: position, then team, then hand over to the card itself. */
export function Walkout({ card, onDone }: { card: Card; onDone: () => void }) {
  const [beat, setBeat] = useState(0)
  const team = TEAMS[card.player.team]

  useEffect(() => {
    if (beat === 3) {
      onDone()
      return
    }
    if (beat > 0) sound.slam()
    const t = setTimeout(() => setBeat(beat + 1), beat === 0 ? 450 : BEAT)
    return () => clearTimeout(t)
  }, [beat, onDone])

  return (
    <motion.div
      className="walkout"
      style={{ '--rarity': RARITY_INFO[card.rarity].color } as CSSProperties}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0, transition: { duration: 0.2 } }}
      onClick={onDone}
    >
      <div className="walkout-lights" />
      {beat === 1 && (
        <motion.p key="pos" className="walkout-pos display" initial={{ scale: 3.5, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: 'spring', stiffness: 380, damping: 24 }}>
          {card.player.position}
        </motion.p>
      )}
      {beat === 2 && (
        <motion.div key="team" className="walkout-team display" initial={{ scale: 2.5, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: 'spring', stiffness: 380, damping: 24 }}>
          <TeamMark team={team} className="walkout-mark" />
          <small>{team.place}</small>
          {team.name}
        </motion.div>
      )}
      <span className="walkout-skip">Tap to skip</span>
    </motion.div>
  )
}
