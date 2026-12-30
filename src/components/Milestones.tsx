import { useState } from 'react'
import { GROUP_NAMES, isReached, MILESTONES, type Milestone, type Reward } from '../data/milestones'
import { claimable, type Save } from '../game/economy'
import { sound } from '../lib/sound'
import { Coins } from './Coins'

interface Props {
  save: Save
  onClaim: (id: string) => void
  onClaimAll: () => void
}

/** Shown before "Show all", so the section doesn't push the cards far down. */
const PREVIEW = 6

export function RewardTag({ reward }: { reward: Reward }) {
  return (
    <span className="flex flex-wrap items-center gap-2">
      {reward.coins ? <Coins amount={reward.coins} /> : null}
      {reward.highStakes ? (
        <span className="hs-tag">{reward.highStakes} High Stakes {reward.highStakes === 1 ? 'pack' : 'packs'}</span>
      ) : null}
    </span>
  )
}

type State = 'ready' | 'progress' | 'claimed'

export function Milestones({ save, onClaim, onClaimAll }: Props) {
  const [showAll, setShowAll] = useState(false)
  const state = (m: Milestone): State =>
    save.claimed.includes(m.id) ? 'claimed' : isReached(m, save.owned) ? 'ready' : 'progress'
  const share = (m: Milestone) => Math.min(1, m.have(save.owned) / m.need)
  const order: Record<State, number> = { ready: 0, progress: 1, claimed: 2 }
  // Ready first, then the ones closest to done, then what's already claimed.
  const sorted = [...MILESTONES].sort((a, b) => order[state(a)] - order[state(b)] || share(b) - share(a))
  const shown = showAll ? sorted : sorted.slice(0, PREVIEW)
  const ready = claimable(save).length
  const done = save.claimed.length

  return (
    <section className="milestones" aria-labelledby="milestones-title">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h3 id="milestones-title" className="display text-4xl">Milestones</h3>
          <p className="text-chalk/75">
            {done} of {MILESTONES.length} claimed{ready > 0 && <>, <b className="text-flag">{ready} ready to claim</b></>}
          </p>
        </div>
        {ready > 1 && (
          <button type="button" className="btn" onClick={() => { onClaimAll(); sound.coins() }}>Claim all {ready}</button>
        )}
      </div>

      <ul className="milestone-list">
        {shown.map((m) => {
          const s = state(m)
          const have = Math.min(m.have(save.owned), m.need)
          return (
            <li key={m.id} className="milestone" data-state={s}>
              <span className="milestone-group">{GROUP_NAMES[m.group]}</span>
              <b className="milestone-name">{m.name}</b>
              <span className="milestone-detail">{m.detail}</span>
              <progress className="progress" value={have} max={m.need} aria-label={`${m.name} progress`} />
              <div className="milestone-foot">
                <RewardTag reward={m.reward} />
                {s === 'ready' ? (
                  <button type="button" className="btn-small" data-ready onClick={() => { onClaim(m.id); sound.coins() }}>Claim</button>
                ) : (
                  <span className="text-chalk/75">{s === 'claimed' ? 'Claimed' : `${have}/${m.need}`}</span>
                )}
              </div>
            </li>
          )
        })}
      </ul>
      <button type="button" className="btn-quiet" aria-expanded={showAll} onClick={() => setShowAll(!showAll)}>
        {showAll ? 'Show fewer' : `Show all ${MILESTONES.length} milestones`}
      </button>
    </section>
  )
}
