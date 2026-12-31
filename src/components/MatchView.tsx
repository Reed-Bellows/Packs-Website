import { useReducedMotion } from 'motion/react'
import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react'
import { LEVEL_IDS, LEVELS, opponentLineup, TEAM_IDS, type Level } from '../data/opponents'
import { TEAMS, type TeamId } from '../data/teams'
import { FIRST_WIN_BONUS, localDate, matchEarnings, type Outcome, type Save } from '../game/economy'
import { rateLineup } from '../game/lineup'
import { canPlay, playMatch, type Choice, type Decision, type MatchEvent, type MatchResult } from '../game/match'
import { sound } from '../lib/sound'
import { Coins } from './Coins'
import { Particles, type ParticlesHandle } from './Particles'
import { PlayerCard, TeamMark } from './PlayerCard'

interface Props {
  save: Save
  onFinish: (level: Level, outcome: Outcome) => void
  onGoToLineup: () => void
}

type Phase = 'pick' | 'matchup' | 'live'
type Game = Generator<MatchEvent, MatchResult, Choice | undefined>

/**
 * How long each moment holds before the next, in ms. Only major moments are listed and held;
 * everything else just moves the score, clock and ball along quickly.
 */
const PACE = { minor: 22, major: 1000, period: 900 }
const SHOWN = 8 // lines of play-by-play on screen

type Shown = MatchEvent & { major?: boolean }
const MAJOR = new Set(['touchdown', 'field-goal', 'turnover', 'safety'])
/** Scores, turnovers and safeties, plus halftime and overtime. Quarter breaks just tick by. */
const isMajor = (e: MatchEvent) =>
  (e.kind === 'play' && !!e.highlight && MAJOR.has(e.highlight)) || (e.kind === 'period' && !e.text.startsWith('End of'))

const periodName = (p: number) => (p <= 4 ? `Q${p}` : p === 5 ? 'OT' : '2OT')
const clockText = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
const randomTeam = (not?: TeamId) => {
  const pool = TEAM_IDS.filter((t) => t !== not)
  return pool[Math.floor(Math.random() * pool.length)]
}
const averageRating = (level: Level) =>
  Math.round(TEAM_IDS.reduce((n, t) => n + (rateLineup(opponentLineup(t, level)).rating ?? 0), 0) / TEAM_IDS.length)

export function MatchView({ save, onFinish, onGoToLineup }: Props) {
  const reduced = useReducedMotion()
  const [phase, setPhase] = useState<Phase>('pick')
  const [level, setLevel] = useState<Level>('rookie')
  const [rival, setRival] = useState<TeamId>(() => randomTeam())
  const [events, setEvents] = useState<Shown[]>([])
  const [decision, setDecision] = useState<Decision | null>(null)
  const [result, setResult] = useState<MatchResult | null>(null)
  const [earned, setEarned] = useState<{ coins: number; bonus: number } | null>(null)
  const [fast, setFast] = useState(false)
  const game = useRef<Game | null>(null)
  const answer = useRef<Choice | undefined>(undefined)
  const afterCall = useRef(false) // the play right after the player's call is always shown
  const particles = useRef<ParticlesHandle>(null)
  const board = useRef<HTMLDivElement>(null)
  const saveRef = useRef(save)
  useEffect(() => { saveRef.current = save })

  const yours = rateLineup(save.lineup)
  const ready = canPlay(save.lineup)
  const bonusReady = localDate() > save.lastWinBonus
  const team = TEAMS[rival]
  const theirs = rateLineup(opponentLineup(rival, level))

  const celebrate = useCallback((colors: string[], count: number) => {
    const box = board.current?.getBoundingClientRect()
    if (!reduced && box) particles.current?.burst(box.left + box.width / 2, box.top + box.height / 2, colors, count, 900)
  }, [reduced])

  const finish = useCallback((r: MatchResult) => {
    const outcome: Outcome = r.winner === 0 ? 'win' : r.winner === 1 ? 'loss' : 'tie'
    setEarned(matchEarnings(saveRef.current, level, outcome, localDate()))
    setResult(r)
    onFinish(level, outcome)
    if (outcome === 'win') {
      sound.coins()
      celebrate(['#ffd23f', '#fff6cf', '#ffffff'], 220)
    }
  }, [level, onFinish, celebrate])

  /** Takes the next moment from the match. Returns what kind of moment it was. */
  const pull = useCallback((quiet: boolean): 'event' | 'decision' | 'done' => {
    if (!game.current) return 'done'
    const step = game.current.next(answer.current)
    answer.current = undefined
    if (step.done) {
      game.current = null
      finish(step.value)
      return 'done'
    }
    const e: Shown = step.value
    if (e.kind === 'play' && afterCall.current) {
      e.major = true
      afterCall.current = false
    } else e.major = isMajor(e)
    setEvents((list) => [...list, e])
    if (e.kind === 'decision') {
      setDecision(e.decision)
      setFast(false) // never skip past a call the player has to make
      return 'decision'
    }
    if (!quiet && e.kind === 'play' && e.highlight === 'touchdown') {
      if (e.team === 0) {
        sound.reveal('legendary')
        celebrate(['#ffd23f', '#ffffff', '#4fd18b'], 120)
      } else sound.slam()
    } else if (!quiet && e.kind === 'play' && e.highlight === 'turnover') sound.slam()
    return 'event'
  }, [finish, celebrate])

  // Plays the match forward, one moment at a time, until a decision or the final whistle.
  useEffect(() => {
    if (phase !== 'live' || decision || result || !game.current) return
    if (fast) {
      for (let i = 0; i < 2000 && pull(true) === 'event'; i++);
      return
    }
    const last = events[events.length - 1]
    const wait = !last ? 400 : !last.major ? PACE.minor : last.kind === 'period' ? PACE.period : PACE.major
    const timer = setTimeout(() => pull(false), wait)
    return () => clearTimeout(timer)
  }, [phase, decision, result, fast, events, pull])

  const kickOff = () => {
    afterCall.current = false
    game.current = playMatch([{ name: 'You', lineup: save.lineup }, { name: team.name, lineup: opponentLineup(rival, level) }], Math.random)
    setEvents([])
    setDecision(null)
    setResult(null)
    setEarned(null)
    setFast(false)
    setPhase('live')
    sound.burst()
  }

  const choose = (choice: Choice) => {
    answer.current = choice
    afterCall.current = choice !== 'air' && choice !== 'balanced' && choice !== 'ground' // a game plan has no single result to show
    setDecision(null)
    sound.flip()
  }

  const newOpponent = () => setRival((r) => randomTeam(r))
  const now = events[events.length - 1]
  const score = result?.score ?? now?.score ?? [0, 0]
  const plays = events
    .filter((e): e is Extract<Shown, { kind: 'play' | 'period' }> => (e.kind === 'play' || e.kind === 'period') && !!e.major)
    .slice(-SHOWN).reverse()
  // The ball's spot from the player's end of the field, for the little field bar.
  const ball = now ? (now.offense === 0 ? now.yardline : 100 - now.yardline) : 25
  // Counts changes of possession. Keyed on it, the ball reappears at the new spot instead of sliding across the field.
  const drive = events.reduce((n, e, i) => (i > 0 && e.offense !== events[i - 1].offense ? n + 1 : n), 0)
  const ours = (now?.offense ?? 0) === 0

  return (
    <section className="mx-auto w-full max-w-4xl px-4 pt-4 pb-16 sm:px-8">
      <Particles ref={particles} />
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h2 className="display text-5xl">Play</h2>
        <p className="text-chalk/75">
          Record {save.record.wins}-{save.record.losses}{save.record.ties ? `-${save.record.ties}` : ''}
        </p>
      </div>

      {!ready && (
        <div className="match-panel mt-6">
          <p className="text-lg font-semibold">Your lineup needs all {10} spots filled to play.</p>
          <p className="text-chalk/75">{yours.filled} of 10 filled. Kickers and offensive linemen count too.</p>
          <button type="button" className="btn" onClick={onGoToLineup}>Go to lineup</button>
        </div>
      )}

      {ready && phase === 'pick' && (
        <div className="mt-6 flex flex-col gap-4">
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
      )}

      {ready && phase === 'matchup' && (
        <div className="match-panel mt-6">
          <div className="matchup">
            <div><span className="display text-4xl">You</span><span>Rating {yours.rating}</span></div>
            <span className="display text-3xl text-chalk/60">vs</span>
            <div style={{ '--team': team.primary, '--team2': team.secondary } as CSSProperties}>
              <TeamMark team={team} className="matchup-mark" />
              <span className="display text-4xl">{team.name}</span>
              <span>{team.place} · {LEVELS[level].name} · Rating {theirs.rating}</span>
            </div>
          </div>
          <div className="flex flex-wrap justify-center gap-3">
            <button type="button" className="btn" autoFocus onClick={kickOff}>Kick off</button>
            <button type="button" className="btn-small" onClick={newOpponent}>Different opponent</button>
            <button type="button" className="btn-quiet" onClick={() => setPhase('pick')}>Change difficulty</button>
          </div>
        </div>
      )}

      {ready && phase === 'live' && (
        <div className="mt-6 flex flex-col gap-4">
          <div ref={board} className="scoreboard" style={{ '--team': team.primary, '--team2': team.secondary } as CSSProperties}>
            <div className="score-side" data-ball={now?.offense === 0 || undefined}>
              <span>You</span><b className="display">{score[0]}</b>
            </div>
            <div className="score-clock display">
              {result ? (result.overtime ? 'Final/OT' : 'Final') : now ? <>{periodName(now.period)} <small>{clockText(now.clock)}</small></> : 'Q1'}
            </div>
            <div className="score-side score-them" data-ball={now?.offense === 1 || undefined}>
              <b className="display">{score[1]}</b><span>{team.name}</span>
            </div>
            <div className="match-field" aria-hidden="true">
              <i key={drive} data-ours={ours || undefined} style={{ left: `${ball}%` }} />
            </div>
          </div>

          {decision && (
            <div className="match-panel decision" role="dialog" aria-label={decision.title}>
              <h3 className="display text-3xl">{decision.title}</h3>
              <p className="text-chalk/75">{decision.detail}</p>
              <div className="decision-options">
                {decision.options.map((o, i) => (
                  <button key={o.choice} type="button" className="decision-option" autoFocus={i === 0} onClick={() => choose(o.choice)}>
                    <b>{o.label}</b><span>{o.hint}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {result && earned && (
            <div className="match-panel result" data-outcome={result.winner === 0 ? 'win' : result.winner === 1 ? 'loss' : 'tie'}>
              <h3 className="display text-6xl">{result.winner === 0 ? 'You win!' : result.winner === 1 ? `${team.name} win` : 'A tie!'}</h3>
              <p className="text-lg">{result.score[0]}-{result.score[1]}{result.overtime ? ' in overtime' : ''}</p>
              <div className="flex flex-wrap items-center justify-center gap-3">
                {earned.coins > 0 && <span className="flex items-center gap-2">Earned <Coins amount={earned.coins} /></span>}
                {earned.bonus > 0 && <span className="flex items-center gap-2 text-flag">First win of the day <Coins amount={earned.bonus} /></span>}
                {earned.coins + earned.bonus === 0 && <span className="text-chalk/75">No coins for a Rookie loss. Try again!</span>}
              </div>
              <div className="mvp">
                <div className="mvp-card"><PlayerCard card={result.mvp.card} /></div>
                <div className="text-left">
                  <span className="text-sm font-semibold tracking-wide text-chalk/60 uppercase">Your MVP</span>
                  <p className="display text-3xl">{result.mvp.card.player.first} {result.mvp.card.player.last}</p>
                  <p className="text-chalk/75">{result.mvp.line}</p>
                </div>
              </div>
              <div className="flex flex-wrap justify-center gap-3">
                <button type="button" className="btn" autoFocus onClick={() => { newOpponent(); setPhase('matchup') }}>Play again</button>
                <button type="button" className="btn-small" onClick={() => setPhase('pick')}>Change difficulty</button>
              </div>
            </div>
          )}

          {!result && !decision && (
            <button type="button" className="btn-small self-center" onClick={() => setFast(true)}>Skip ahead</button>
          )}

          <ol className="ticker" aria-live="polite" aria-label="Play-by-play">
            {plays.map((e, i) => (
              <li key={events.length - i} data-kind={e.kind} data-highlight={e.kind === 'play' ? e.highlight : undefined} data-team={e.kind === 'play' ? e.team : undefined}>
                <span className="ticker-time">{periodName(e.period)} {clockText(e.clock)}</span>
                <span>{e.text}</span>
              </li>
            ))}
          </ol>
        </div>
      )}
    </section>
  )
}
