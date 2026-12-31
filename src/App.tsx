import { useState } from 'react'
import { Coins } from './components/Coins'
import { CollectionView } from './components/CollectionView'
import { DailyReward } from './components/DailyReward'
import { LineupView } from './components/LineupView'
import { PlayView } from './components/PlayView'
import { PackOpener } from './components/PackOpener'
import { isMuted, setMuted } from './lib/sound'
import { useGame } from './lib/useGame'
import { canClaim, claimable } from './game/economy'

type View = 'packs' | 'collection' | 'lineup' | 'play'

export default function App() {
  const [view, setView] = useState<View>('packs')
  const [mute, setMute] = useState(isMuted)
  const [dailyOpen, setDailyOpen] = useState(false)
  const game = useGame()
  const { save, today } = game

  const ready = claimable(save).length
  const tab = (id: View, label: string, badge = 0) => (
    <button
      type="button"
      onClick={() => setView(id)}
      aria-current={view === id ? 'page' : undefined}
      className="nav-tab"
    >
      {label}
      {badge > 0 && <span className="nav-badge" aria-label={`, ${badge} milestones ready to claim`}>{badge}</span>}
    </button>
  )

  return (
    <div className="flex min-h-dvh flex-col">
      <header className="relative z-20 flex items-center gap-1 px-3 py-3 sm:gap-2 sm:px-8">
        <h1 className="display mr-auto text-2xl whitespace-nowrap sm:text-3xl" aria-label="Fourth & Foil">
          <span className="hidden sm:inline">Fourth <span className="text-flag">&amp;</span> Foil</span>
          <span className="sm:hidden">4<span className="text-flag">&amp;</span>F</span>
        </h1>
        <nav className="flex" aria-label="Main">
          {tab('packs', 'Packs')}
          {tab('collection', 'Collection', ready)}
          {tab('lineup', 'Lineup')}
          {tab('play', 'Play')}
        </nav>
        <span key={save.coins} className="balance"><Coins amount={save.coins} compact /></span>
        <button
          type="button"
          className="nav-tab"
          aria-label={mute ? 'Turn sound on' : 'Turn sound off'}
          onClick={() => {
            setMuted(!mute)
            setMute(!mute)
          }}
        >
          <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M4 9v6h4l5 4V5L8 9z" fill="currentColor" />
            {mute ? <path d="M17 9l5 6M22 9l-5 6" /> : <path d="M17 9a4 4 0 0 1 0 6M19.500 6a8 8 0 0 1 0 12" />}
          </svg>
        </button>
      </header>
      <main className="flex flex-1 flex-col">
        {view === 'packs' && (
          <PackOpener
            save={save}
            onBuy={game.buy}
            onSellAll={game.sellAll}
            dailyReady={canClaim(save, today)}
            onAddTestCoins={game.addTestCoins}
            onEmptyWallet={game.emptyWallet}
            onResetFreePack={game.resetFreePack}
            onOpenDaily={() => setDailyOpen(true)}
            onViewCollection={() => setView('collection')}
          />
        )}
        {view === 'lineup' && (
          <LineupView save={save} onSetSlot={game.setSlot} onPickBest={game.pickBest} onOpenPacks={() => setView('packs')} />
        )}
        {view === 'play' && (
          <PlayView
            save={save}
            onFinishMatch={game.finishMatch}
            onEnterPlayoff={game.enterPlayoff}
            onKickOffPlayoff={game.kickOffPlayoff}
            onFinishPlayoffGame={game.finishPlayoffGame}
            onForfeitPlayoff={game.forfeitPlayoff}
            onAbandonPlayoff={game.abandonPlayoff}
            onGoToLineup={() => setView('lineup')}
          />
        )}
        {view === 'collection' && (
          <CollectionView
            save={save}
            onSell={game.sell}
            onSellAll={game.sellAll}
            onClaim={game.claimMilestone}
            onClaimAll={game.claimAllMilestones}
            onOpenPacks={() => setView('packs')}
          />
        )}
      </main>
      {dailyOpen && <DailyReward save={save} today={today} onClaim={game.claim} onClose={() => setDailyOpen(false)} />}
    </div>
  )
}
