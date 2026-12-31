import { useEffect, useState, type CSSProperties } from 'react'
import { LEVEL_IDS, LEVELS, type Level } from '../data/opponents'
import { PLAYOFFS, ROUND_NAMES } from '../data/playoffs'
import { TEAMS, type TeamId } from '../data/teams'
import { localDate, matchEarnings, type Save } from '../game/economy'
import { rateLineup } from '../game/lineup'
import type { MatchResult } from '../game/match'
import { champion, currentRound, field, lineupOf, opponent, ratingRange, ROUNDS, type Entrant, type PlayoffRun } from '../game/playoffs'
import { Coins } from './Coins'
import { LiveMatch, MatchSummary } from './LiveMatch'
import { Earned, Matchup } from './MatchView'
import { RewardTag } from './Milestones'
import { TeamMark } from './PlayerCard'
import { TeamCrest } from './TeamCrest'

interface Props {
  save: Save
  onEnter: (level: Level) => void
  onKickOff: () => void
  onFinishGame: (score: [number, number]) => void
  onForfeit: () => void
  onAbandon: () => void
}

interface Played { result: MatchResult; round: number; coins: number; bonus: number; rival: TeamId }

export function PlayoffView({ save, onEnter, onKickOff, onFinishGame, onForfeit, onAbandon }: Props) {
  const run = save.playoff
  const [live, setLive] = useState(false)
  const [gameId, setGameId] = useState(0)
  const [played, setPlayed] = useState<Played | null>(null)
  const [confirmQuit, setConfirmQuit] = useState(false)

  // Arriving with a game still marked as under way means it was left before the end: that's a loss.
  // Only checked on arrival; forfeiting twice is harmless, as the second finds nothing under way.
  useEffect(() => { if (save.playoff?.inGame) onForfeit() }, [])

  const round = run ? currentRound(run) : null
  const rival = run ? opponent(run) : null

  const kickOff = () => {
    setPlayed(null)
    setGameId((n) => n + 1)
    setLive(true)
    onKickOff()
  }

  const end = (result: MatchResult) => {
    if (!run || round === null || !rival) return
    const outcome = result.winner === 0 ? 'win' : 'loss'
    setPlayed({ result, round, rival, ...matchEarnings(save, run.level, outcome, localDate()) })
    onFinishGame(result.score)
  }

  // ---- A game in progress, or just finished ----
  if (live && run && (rival || played)) {
    const facing = played?.rival ?? rival!
    const r = played?.round ?? round!
    const won = played?.result.winner === 0
    const title = !played ? '' : won ? (r === ROUNDS - 1 ? 'Champions!' : `On to the ${ROUND_NAMES[r + 1]}!`) : 'Knocked out'
    return (
      <LiveMatch
        key={gameId}
        lineup={save.lineup}
        rival={facing}
        rivalLineup={lineupOf(run, facing)}
        playoff
        label={`${LEVELS[run.level].name} playoffs · ${ROUND_NAMES[r]}`}
        onEnd={end}
        after={played && (
          <MatchSummary
            result={played.result}
            title={title}
            note={
              <>
                <Earned coins={played.coins} bonus={played.bonus} level={run.level} />
                {won && r === ROUNDS - 1 && <Trophy level={run.level} />}
              </>
            }
          >
            <button type="button" className="btn" autoFocus onClick={() => setLive(false)}>
              {won && r < ROUNDS - 1 ? 'Back to the bracket' : 'See the final bracket'}
            </button>
          </MatchSummary>
        )}
      />
    )
  }

  // ---- A run under way, between games ----
  if (run && run.status === 'playing' && round !== null && rival) {
    const team = TEAMS[rival]
    return (
      <div className="flex flex-col gap-5">
        <div className="match-panel">
          <p className="font-semibold tracking-wide text-chalk/75 uppercase">{LEVELS[run.level].name} playoffs · {ROUND_NAMES[round]}</p>
          <Matchup yours={rateLineup(save.lineup).rating} rival={rival} detail={`${team.place} · Rating ${rateLineup(lineupOf(run, rival)).rating}`} />
          <p className="text-sm text-chalk/75">Lose and you’re out. Leaving during the game counts as a loss.</p>
          <div className="flex flex-wrap justify-center gap-3">
            <button type="button" className="btn" autoFocus onClick={kickOff}>Play the {ROUND_NAMES[round]}</button>
            {confirmQuit ? (
              <span className="flex flex-wrap items-center gap-2">
                Give up this run? The entry fee isn’t refunded.
                <button type="button" className="btn-small" onClick={() => { onAbandon(); setConfirmQuit(false) }}>Give up</button>
                <button type="button" className="btn-quiet" onClick={() => setConfirmQuit(false)}>Keep playing</button>
              </span>
            ) : (
              <button type="button" className="btn-quiet" onClick={() => setConfirmQuit(true)}>Give up run</button>
            )}
          </div>
        </div>
        <Bracket run={run} />
      </div>
    )
  }

  // ---- Choosing a playoff, with the last run's bracket underneath ----
  const winner = run ? champion(run) : null
  return (
    <div className="flex flex-col gap-5">
      <p>
        Eight teams, three rounds, single elimination. Each round is tougher than the last.
        Every win pays like a match, and the champion takes the prize.
      </p>
      <ul className="level-list">
        {LEVEL_IDS.map((id) => {
          const p = PLAYOFFS[id]
          const short = p.fee - save.coins
          const titles = save.trophies[id] ?? 0
          return (
            <li key={id}>
              <div className="level playoff-level">
                <b className="display">{LEVELS[id].name}</b>
                <span>Opponents rated {ratingRange(id).join(' to ')}</span>
                <span className="flex flex-wrap items-center gap-2">Prize <RewardTag reward={p.prize} /></span>
                {titles > 0 && <span className="text-flag">{titles} {titles === 1 ? 'title' : 'titles'}</span>}
                <button type="button" className="btn-small mt-1" disabled={short > 0} onClick={() => onEnter(id)}>
                  Enter for <Coins amount={p.fee} />
                </button>
                {short > 0 && <span className="text-sm text-chalk/60">{short} more coins to enter</span>}
              </div>
            </li>
          )
        })}
      </ul>
      {run && (
        <div className="flex flex-col gap-3">
          <h3 className="display text-3xl">
            Last run: {run.status === 'champion' ? 'Champions!' : winner ? `${winner === 'you' ? 'You' : TEAMS[winner].name} won the title` : 'Ended early'}
          </h3>
          <Bracket run={run} />
        </div>
      )}
    </div>
  )
}

function Trophy({ level }: { level: Level }) {
  return (
    <div className="trophy">
      <svg viewBox="0 0 64 64" aria-hidden="true">
        <path d="M18 6h28v14a14 14 0 0 1-28 0zM18 10H8v6a10 10 0 0 0 10 10M46 10h10v6a10 10 0 0 1-10 10" fill="none" stroke="currentColor" strokeWidth="4" strokeLinejoin="round" />
        <path d="M28 34h8v10h-8zM20 46h24v6H20zM16 52h32v6H16z" fill="currentColor" />
      </svg>
      <span>{LEVELS[level].name} champions · <RewardTag reward={PLAYOFFS[level].prize} /></span>
    </div>
  )
}

/** The whole bracket: quarterfinals, semifinals, the championship and the champion. */
function Bracket({ run }: { run: PlayoffRun }) {
  const rating = (e: Entrant) => (e === 'you' ? null : rateLineup(lineupOf(run, e)).rating)
  const columns = ROUND_NAMES.map((name, r) => {
    const teams = field(run, r)
    const games = run.games.filter((g) => g.round === r)
    const slots = Array.from({ length: 4 >> r }, (_, i) => {
      const game = games[i]
      if (game) return { a: game.a, b: game.b, score: game.score as [number, number] | null, winner: game.winner as Entrant | null }
      return { a: teams[i * 2] ?? null, b: teams[i * 2 + 1] ?? null, score: null, winner: null }
    })
    return { name, slots }
  })
  const winner = champion(run)
  const row = (e: Entrant | null, points: number | null, won: boolean | null) => (
    <div className="bracket-team" data-you={e === 'you' || undefined} data-won={won || undefined} data-lost={won === false || undefined}>
      {e === null ? <span className="text-chalk/50">To be decided</span> : e === 'you' ? <><TeamCrest className="bracket-mark" /><b>You</b></> : (
        <>
          <TeamMark team={TEAMS[e]} className="bracket-mark" />
          <span>{TEAMS[e].name} <small>{rating(e)}</small></span>
        </>
      )}
      {points !== null && <b className="ml-auto tabular-nums">{points}</b>}
    </div>
  )
  return (
    <div className="bracket" aria-label="Playoff bracket">
      {columns.map((col) => (
        <div key={col.name} className="bracket-round">
          <h4>{col.name}</h4>
          {col.slots.map((s, i) => (
            <div key={i} className="bracket-game">
              {row(s.a, s.score?.[0] ?? null, s.winner ? s.winner === s.a : null)}
              {row(s.b, s.score?.[1] ?? null, s.winner ? s.winner === s.b : null)}
            </div>
          ))}
        </div>
      ))}
      <div className="bracket-round">
        <h4>Champion</h4>
        <div className="bracket-game bracket-champion" style={winner && winner !== 'you' ? { '--team': TEAMS[winner].primary } as CSSProperties : undefined}>
          {row(winner, null, winner ? true : null)}
        </div>
      </div>
    </div>
  )
}
