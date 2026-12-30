import { useCallback, useState } from 'react'
import { CARDS, type Card } from '../data/cards'

/** Card id -> number of copies owned. */
export type Collection = Record<string, number>
const KEY = 'fourth-and-foil:collection:v1'

export function readItem(key: string): string | null {
  try {
    return localStorage.getItem(key)
  } catch {
    return null
  }
}

export function writeItem(key: string, value: string) {
  try {
    localStorage.setItem(key, value)
  } catch {
    // Storage blocked or full: the game still works, it just won't remember.
  }
}

function load(): Collection {
  try {
    const raw: unknown = JSON.parse(readItem(KEY) ?? '{}')
    if (typeof raw !== 'object' || raw === null) return {}
    const saved = raw as Record<string, unknown>
    const out: Collection = {}
    for (const { id } of CARDS) {
      const n = saved[id]
      if (typeof n === 'number' && Number.isInteger(n) && n > 0) out[id] = n
    }
    return out
  } catch {
    return {}
  }
}

export function useCollection() {
  const [owned, setOwned] = useState(load)
  const add = useCallback((cards: Card[]) => {
    // Re-read storage so packs opened in another tab aren't overwritten.
    const next = { ...load() }
    for (const c of cards) next[c.id] = (next[c.id] ?? 0) + 1
    writeItem(KEY, JSON.stringify(next))
    setOwned(next)
  }, [])
  return { owned, add }
}
