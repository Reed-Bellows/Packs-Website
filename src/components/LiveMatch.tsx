import { useReducedMotion } from 'motion/react'
import { useCallback, useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { TEAMS, type TeamId } from '../data/teams'
import type { Lineup } from '../game/lineup'
import { playMatch, type Choice, type Decision, type MatchEvent, type MatchResult } from '../game/match'
import { sound } from '../lib/sound'
import { Particles, type ParticlesHandle } from './Particles'
import { PlayerCard, TeamMark } from './PlayerCard'
import { TeamCrest } from './TeamCrest'

interface Props {
  lineup: Lineup
  rival: TeamId
  rivalLineup: Lineup
  /** Playoff games go to overtime until someone scores. */
  playoff?: boolean
  /** Shown above the scoreboard, e.g. "Pro playoffs: Semifinal". */
  label?: string
  /** Called once, at the final whistle. */
  onEnd: (result: MatchResult) => void
  /** Shown under the scoreboard once the game is over. */
  after?: ReactNode
}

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

export const periodName = (p: number) => (p <= 4 ? `Q${p}` : p === 5 ? 'OT' : `${p - 4}OT`)
const clockText = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`

/** One match, played out live: scoreboard, play-by-play and the player's calls. Starts on mount. */
export function LiveMatch({ lineup, rival, rivalLineup, playoff = false, label, onEnd, after }: Props) {
  const reduced = useReducedMotion()
  const team = TEAMS[rival]
  const [events, setEvents] = useState<Shown[]>([])
  const [decision, setDecision] = useState<Decision | null>(null)
  const [result, setResult] = useState<MatchResult | null>(null)
  const [fast, setFast] = useState(false)
  const game = useRef<Game | null>(null)
  const answer = useRef<Choice | undefined>(undefined)
  const afterCall = useRef(false) // the play right after the player's call is always shown
  const particles = useRef<ParticlesHandle>(null)
  const board = useRef<HTMLDivElement>(null)
  const ended = useRef(onEnd)
  useEffect(() => { ended.current = onEnd })

  useEffect(() => {
    game.current = playMatch([{ name: 'You', lineup }, { name: team.name, lineup: rivalLineup }], Math.random, { playoff })
    sound.burst()
    return () => { game.current = null }
    // A new game starts only when the component is mounted afresh (its parent keys it per game).
  }, [])

  const celebrate = useCallback((colors: string[], count: number) => {
    const box = board.current?.getBoundingClientRect()
    if (!reduced && box) particles.current?.burst(box.left + box.width / 2, box.top + box.height / 2, colors, count, 900)
  }, [reduced])

  /** Takes the next moment from the match. Returns what kind of moment it was. */
  const pull = useCallback((quiet: boolean): 'event' | 'decision' | 'done' => {
    if (!game.current) return 'done'
    const step = game.current.next(answer.current)
    answer.current = undefined
    if (step.done) {
      game.current = null
      setResult(step.value)
      ended.current(step.value)
      if (step.value.winner === 0) {
        sound.coins()
        celebrate(['#ffd23f', '#fff6cf', '#ffffff'], 220)
      }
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
  }, [celebrate])

  // Plays the match forward, one moment at a time, until a decision or the final whistle.
  useEffect(() => {
    if (decision || result || !game.current) return
    if (fast) {
      for (let i = 0; i < 5000 && pull(true) === 'event'; i++);
      return
    }
    const last = events[events.length - 1]
    const wait = !last ? 400 : !last.major ? PACE.minor : last.kind === 'period' ? PACE.period : PACE.major
    const timer = setTimeout(() => pull(false), wait)
    return () => clearTimeout(timer)
  }, [decision, result, fast, events, pull])

  const choose = (choice: Choice) => {
    answer.current = choice
    afterCall.current = choice !== 'air' && choice !== 'balanced' && choice !== 'ground' // a game plan has no single result to show
    setDecision(null)
    sound.flip()
  }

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
  const final = result ? (result.overtime ? `Final/${periodName(Math.max(5, now?.period ?? 5))}` : 'Final') : null

  return (
    <div className="flex flex-col gap-4">
      <Particles ref={particles} />
      {label && <p className="text-center font-semibold tracking-wide text-chalk/75 uppercase">{label}</p>}
      <div ref={board} className="scoreboard" style={{ '--team': team.primary, '--team2': team.secondary } as CSSProperties}>
        <div className="score-side" data-ball={now?.offense === 0 || undefined}>
          <TeamCrest className="score-crest" /><span>You</span><b className="display">{score[0]}</b>
        </div>
        <div className="score-clock display">
          {final ?? (now ? <>{periodName(now.period)} <small>{clockText(now.clock)}</small></> : 'Q1')}
        </div>
        <div className="score-side score-them" data-ball={now?.offense === 1 || undefined}>
          <b className="display">{score[1]}</b><span>{team.name}</span><TeamMark team={team} className="score-crest score-mark" />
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

      {result && after}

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
  )
}

/** The final score, what it paid and the player's MVP, with room for buttons underneath. */
export function MatchSummary({ result, title, children, note }: { result: MatchResult; title: string; note?: ReactNode; children?: ReactNode }) {
  return (
    <div className="match-panel result" data-outcome={result.winner === 0 ? 'win' : result.winner === 1 ? 'loss' : 'tie'}>
      <h3 className="display text-6xl">{title}</h3>
      <p className="text-lg">{result.score[0]}-{result.score[1]}{result.overtime ? ' in overtime' : ''}</p>
      {note}
      <div className="mvp">
        <div className="mvp-card"><PlayerCard card={result.mvp.card} /></div>
        <div className="text-left">
          <span className="text-sm font-semibold tracking-wide text-chalk/60 uppercase">Your MVP</span>
          <p className="display text-3xl">{result.mvp.card.player.first} {result.mvp.card.player.last}</p>
          <p className="text-chalk/75">{result.mvp.line}</p>
        </div>
      </div>
      {children}
    </div>
  )
}
