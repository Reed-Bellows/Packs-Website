import { useEffect, useRef } from 'react'
import { canClaim, DAILY_REWARDS, ladderDay, type Save } from '../game/economy'
import { sound } from '../lib/sound'
import { Coins } from './Coins'

interface Props { save: Save; today: string; onClaim: () => void; onClose: () => void }

export function DailyReward({ save, today, onClaim, onClose }: Props) {
  const dialog = useRef<HTMLDialogElement>(null)
  const ready = canClaim(save, today)
  const next = ladderDay(save.claims)
  // Straight after claiming the last day, show the finished ladder rather than an empty new one.
  const claimed = !ready && next === 0 && save.claims > 0 ? DAILY_REWARDS.length : next

  useEffect(() => {
    const el = dialog.current
    el?.showModal()
    return () => el?.close()
  }, [])

  return (
    <dialog
      ref={dialog}
      className="daily"
      aria-labelledby="daily-title"
      onCancel={(e) => { e.preventDefault(); onClose() }}
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <div className="daily-body">
        <h2 id="daily-title" className="display text-4xl">Daily reward</h2>
        <p>{ready ? 'Claim your coins for today.' : 'Claimed for today. Your next reward unlocks at midnight.'}</p>
        <ol className="ladder">
          {DAILY_REWARDS.map((amount, i) => {
            const state = i < claimed ? 'claimed' : i === claimed && ready ? 'ready' : 'waiting'
            return (
              <li key={i} data-state={state}>
                <span>Day {i + 1}</span>
                <Coins amount={amount} />
                <small>{state === 'claimed' ? 'Claimed' : state === 'ready' ? 'Today' : i === claimed ? 'Next' : '\u00a0'}</small>
              </li>
            )
          })}
        </ol>
        <p className="text-sm text-chalk/75">Missing a day won’t reset your progress.</p>
        {ready ? (
          <div className="flex items-center justify-center gap-3">
            <button type="button" className="btn" onClick={() => { onClaim(); sound.coins() }}>
              Claim {DAILY_REWARDS[next].toLocaleString()} coins
            </button>
            <button type="button" className="btn-quiet" onClick={onClose}>Later</button>
          </div>
        ) : (
          <button type="button" className="btn" autoFocus onClick={onClose}>Done</button>
        )}
      </div>
    </dialog>
  )
}
