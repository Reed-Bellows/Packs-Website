import { useState } from 'react'
import { LINEUP_SLOTS, rateLineup } from '../game/lineup'
import type { Level } from '../data/opponents'
import type { Outcome, Save } from '../game/economy'
import { canPlay } from '../game/match'
import { MatchView } from './MatchView'
import { PlayoffView } from './PlayoffView'

interface Props {
  save: Save
  onFinishMatch: (level: Level, outcome: Outcome) => void
  onEnterPlayoff: (level: Level) => void
  onKickOffPlayoff: () => void
  onFinishPlayoffGame: (score: [number, number]) => void
  onForfeitPlayoff: () => void
  onAbandonPlayoff: () => void
  onGoToLineup: () => void
}

type Mode = 'exhibition' | 'playoffs'

/** The Play tab: single exhibition matches, or a playoff run. */
export function PlayView(props: Props) {
  const { save } = props
  // Open on the playoffs while a run is going, so it's easy to pick up again.
  const [mode, setMode] = useState<Mode>(() => (save.playoff?.status === 'playing' ? 'playoffs' : 'exhibition'))
  const { wins, losses, ties } = save.record
  const titles = Object.values(save.trophies).reduce((n, t) => n + (t ?? 0), 0)
  const filled = rateLineup(save.lineup).filled

  return (
    <section className="mx-auto w-full max-w-4xl px-4 pt-4 pb-16 sm:px-8">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h2 className="display text-5xl">Play</h2>
        <p className="text-chalk/75">
          Record {wins}-{losses}{ties ? `-${ties}` : ''}{titles > 0 && ` · ${titles} playoff ${titles === 1 ? 'title' : 'titles'}`}
        </p>
      </div>
      <div className="pack-picker mt-4 self-start" role="group" aria-label="Game mode">
        {(['exhibition', 'playoffs'] as const).map((m) => (
          <button key={m} type="button" aria-pressed={mode === m} onClick={() => setMode(m)}>
            {m === 'exhibition' ? 'Exhibition' : 'Playoffs'}
          </button>
        ))}
      </div>
      <div className="mt-6">
        {!canPlay(save.lineup) ? (
          <div className="match-panel">
            <p className="text-lg font-semibold">Your lineup needs all {LINEUP_SLOTS.length} spots filled to play.</p>
            <p className="text-chalk/75">{filled} of {LINEUP_SLOTS.length} filled. Kickers and offensive linemen count too.</p>
            <button type="button" className="btn" onClick={props.onGoToLineup}>Go to lineup</button>
          </div>
        ) : mode === 'exhibition' ? (
          <MatchView save={save} onFinish={props.onFinishMatch} />
        ) : (
          <PlayoffView
            save={save}
            onEnter={props.onEnterPlayoff}
            onKickOff={props.onKickOffPlayoff}
            onFinishGame={props.onFinishPlayoffGame}
            onForfeit={props.onForfeitPlayoff}
            onAbandon={props.onAbandonPlayoff}
          />
        )}
      </div>
    </section>
  )
}
