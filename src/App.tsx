import { useState } from 'react'
import { CollectionView } from './components/CollectionView'
import { PackOpener } from './components/PackOpener'
import { isMuted, setMuted } from './lib/sound'
import { useCollection } from './lib/storage'

type View = 'packs' | 'collection'

export default function App() {
  const [view, setView] = useState<View>('packs')
  const [mute, setMute] = useState(isMuted)
  const { owned, add } = useCollection()

  const tab = (id: View, label: string) => (
    <button
      type="button"
      onClick={() => setView(id)}
      aria-current={view === id ? 'page' : undefined}
      className="nav-tab"
    >
      {label}
    </button>
  )

  return (
    <div className="flex min-h-dvh flex-col">
      <header className="relative z-20 flex items-center gap-2 px-4 py-3 sm:px-8">
        <h1 className="display mr-auto text-2xl whitespace-nowrap sm:text-3xl">
          Fourth <span className="text-flag">&amp;</span> Foil
        </h1>
        <nav className="flex" aria-label="Main">
          {tab('packs', 'Packs')}
          {tab('collection', 'Collection')}
        </nav>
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
        {view === 'packs' ? (
          <PackOpener owned={owned} onPull={add} onViewCollection={() => setView('collection')} />
        ) : (
          <CollectionView owned={owned} onOpenPacks={() => setView('packs')} />
        )}
      </main>
    </div>
  )
}
