import { useState, type CSSProperties } from 'react'
import { LEVEL_IDS, LEVELS, opponentLineup, TEAM_IDS, type Level } from '../data/opponents'
import { TEAMS, type TeamId } from '../data/teams'
import { FIRST_WIN_BONUS, localDate, matchEarnings, type Outcome, type Save } from '../game/economy'
import { rateLineup } from '../game/lineup'
import type { MatchResult } from '../game/match'
import { Coins } from './Coins'
import { LiveMatch, MatchSummary } from './LiveMatch'
import { TeamMark } from './PlayerCard'
import { TeamCrest } from './TeamCrest'

interface Props {
  save: Save
  onFinish: (level: Level, outcome: Outcome) => void
}

type Phase = 'pick' | 'matchup' | 'live'

export const randomTeam = (not?: TeamId) => {
  const pool = TEAM_IDS.filter((t) => t !== not)
  return pool[Math.floor(Math.random() * pool.length)]
}
const averageRating = (level: Level) =>
  Math.round(TEAM_IDS.reduce((n, t) => n + (rateLineup(opponentLineup(t, level)).rating ?? 0), 0) / TEAM_IDS.length)

/** Exhibition: a single match against a team at the difficulty you pick. */
export function MatchView({ save, onFinish }: Props) {
  const [phase, setPhase] = useState<Phase>('pick')
  const [level, setLevel] = useState<Level>('rookie')
  const [rival, setRival] = useState<TeamId>(() => randomTeam())
  const [gameId, setGameId] = useState(0)
  const [done, setDone] = useState<{ result: MatchResult; coins: number; bonus: number } | null>(null)

  const yours = rateLineup(save.lineup)
  const bonusReady = localDate() > save.lastWinBonus
  const team = TEAMS[rival]
  const theirs = rateLineup(opponentLineup(rival, level))
  const newOpponent = () => setRival((r) => randomTeam(r))

  const end = (result: MatchResult) => {
    const outcome: Outcome = result.winner === 0 ? 'win' : result.winner === 1 ? 'loss' : 'tie'
    setDone({ result, ...matchEarnings(save, level, outcome, localDate()) })
    onFinish(level, outcome)
  }

  if (phase === 'pick') return (
    <div className="flex flex-col gap-4">
      <p>
        Your team rating: <b className="text-flag">{yours.rating}</b>.{' '}
        {bonusReady
          ? <>Your first win today pays a bonus <Coins amount={FIRST_WIN_BONUS} />.</>
          : 'You’ve had today’s first-win bonus. Come back tomorrow for another.'}
      </p>
      <ul className="level-list">
        {LEVEL_IDS.map((id) => (
          <li key={id}>
            <button type="button" className="level" onClick={() => { setLevel(id); newOpponent(); setPhase('matchup') }}>
              <b className="display">{LEVELS[id].name}</b>
              <span>Teams rated about {averageRating(id)}</span>
              <span className="flex items-center gap-2">Win <Coins amount={LEVELS[id].win} /></span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  )

  if (phase === 'matchup') return (
    <div className="match-panel">
      <Matchup yours={yours.rating} rival={rival} detail={`${team.place} · ${LEVELS[level].name} · Rating ${theirs.rating}`} />
      <div className="flex flex-wrap justify-center gap-3">
        <button type="button" className="btn" autoFocus onClick={() => { setDone(null); setGameId((n) => n + 1); setPhase('live') }}>Kick off</button>
        <button type="button" className="btn-small" onClick={newOpponent}>Different opponent</button>
        <button type="button" className="btn-quiet" onClick={() => setPhase('pick')}>Change difficulty</button>
      </div>
    </div>
  )

  return (
    <LiveMatch
      key={gameId}
      lineup={save.lineup}
      rival={rival}
      rivalLineup={opponentLineup(rival, level)}
      label={`Exhibition · ${LEVELS[level].name}`}
      onEnd={end}
      after={done && (
        <MatchSummary
          result={done.result}
          title={done.result.winner === 0 ? 'You win!' : done.result.winner === 1 ? `${team.name} win` : 'A tie!'}
          note={<Earned coins={done.coins} bonus={done.bonus} level={level} />}
        >
          <div className="flex flex-wrap justify-center gap-3">
            <button type="button" className="btn" autoFocus onClick={() => { newOpponent(); setPhase('matchup') }}>Play again</button>
            <button type="button" className="btn-small" onClick={() => setPhase('pick')}>Change difficulty</button>
          </div>
        </MatchSummary>
      )}
    />
  )
}

/** You against a team, side by side. */
export function Matchup({ yours, rival, detail }: { yours: number | null; rival: TeamId; detail: string }) {
  const team = TEAMS[rival]
  return (
    <div className="matchup">
      <div><TeamCrest className="matchup-mark matchup-crest" /><span className="display text-4xl">You</span><span>Rating {yours}</span></div>
      <span className="display text-3xl text-chalk/60">vs</span>
      <div style={{ '--team': team.primary, '--team2': team.secondary } as CSSProperties}>
        <TeamMark team={team} className="matchup-mark" />
        <span className="display text-4xl">{team.name}</span>
        <span>{detail}</span>
      </div>
    </div>
  )
}

/** What a match paid. */
export function Earned({ coins, bonus, level }: { coins: number; bonus: number; level: Level }) {
  return (
    <div className="flex flex-wrap items-center justify-center gap-3">
      {coins > 0 && <span className="flex items-center gap-2">Earned <Coins amount={coins} /></span>}
      {bonus > 0 && <span className="flex items-center gap-2 text-flag">First win of the day <Coins amount={bonus} /></span>}
      {coins + bonus === 0 && <span className="text-chalk/75">No coins for a {LEVELS[level].name} loss. Try again!</span>}
    </div>
  )
}
