import { useCallback, useEffect, useMemo, useState } from 'react'
import { CARDS, type Card } from '../data/cards'
import { MILESTONES_BY_ID } from '../data/milestones'
import { LEVEL_IDS, type Level } from '../data/opponents'
import { abandon, cleanRun, enterPlayoff, finishGame, forfeitIfLeft, kickOff } from '../game/playoffs'
import { PACKS, type PackId } from '../data/packs'
import {
  buyPack, claimAllMilestones, claimDaily, claimMilestone, recordMatch, type Outcome, localDate, sellAllSpares, sellSpare, STARTING_COINS, type Collection, type Save,
} from '../game/economy'
import { bestLineup, cleanLineup, setSlot, type SlotId } from '../game/lineup'
import { readItem, writeItem } from './storage'

const COLLECTION_KEY = 'fourth-and-foil:collection:v1'
const WALLET_KEY = 'fourth-and-foil:wallet:v1'
const LINEUP_KEY = 'fourth-and-foil:lineup:v1'

function readObject(key: string): Record<string, unknown> {
  try {
    const value: unknown = JSON.parse(readItem(key) ?? '{}')
    return typeof value === 'object' && value !== null ? (value as Record<string, unknown>) : {}
  } catch {
    return {}
  }
}

const count = (v: unknown, fallback: number) =>
  typeof v === 'number' && Number.isSafeInteger(v) && v >= 0 ? v : fallback

function load(): Save {
  const cards = readObject(COLLECTION_KEY)
  const wallet = readObject(WALLET_KEY)
  const owned: Collection = {}
  for (const { id } of CARDS) {
    const n = count(cards[id], 0)
    if (n > 0) owned[id] = n
  }
  const { lastClaim } = wallet
  const trophies = typeof wallet.trophies === 'object' && wallet.trophies !== null ? (wallet.trophies as Record<string, unknown>) : {}
  const record = typeof wallet.record === 'object' && wallet.record !== null ? (wallet.record as Record<string, unknown>) : {}
  return {
    owned,
    coins: count(wallet.coins, STARTING_COINS),
    claims: count(wallet.claims, 0),
    lastClaim: typeof lastClaim === 'string' && /^\d{4}-\d\d-\d\d$/.test(lastClaim) ? lastClaim : '',
    // Never in the future, so a clock that was set back can't hold the free pack hostage.
    lastFreePack: Math.min(count(wallet.lastFreePack, 0), Date.now()),
    claimed: Array.isArray(wallet.claimed)
      ? [...new Set(wallet.claimed.filter((id): id is string => typeof id === 'string' && MILESTONES_BY_ID.has(id)))]
      : [],
    freeHighStakes: count(wallet.freeHighStakes, 0),
    record: {
      wins: count(record.wins, 0), losses: count(record.losses, 0), ties: count(record.ties, 0),
    },
    playoff: cleanRun(wallet.playoff),
    trophies: Object.fromEntries(LEVEL_IDS.map((l) => [l, count(trophies[l], 0)])),
    lastWinBonus: typeof wallet.lastWinBonus === 'string' && /^\d{4}-\d\d-\d\d$/.test(wallet.lastWinBonus) ? wallet.lastWinBonus : '',
    lineup: cleanLineup(readObject(LINEUP_KEY), owned),
  }
}

function store({ owned, lineup, ...wallet }: Save) {
  writeItem(LINEUP_KEY, JSON.stringify(lineup))
  writeItem(COLLECTION_KEY, JSON.stringify(owned))
  writeItem(WALLET_KEY, JSON.stringify(wallet))
}

/** The player's saved game, plus today's date so the daily reward unlocks at midnight. */
export function useGame() {
  const [save, setSave] = useState(load)
  const [today, setToday] = useState(() => localDate())

  useEffect(() => {
    const tick = () => setToday(localDate())
    const sync = () => setSave(load()) // another tab changed the save
    const timer = setInterval(tick, 30_000)
    document.addEventListener('visibilitychange', tick)
    addEventListener('storage', sync)
    return () => {
      clearInterval(timer)
      document.removeEventListener('visibilitychange', tick)
      removeEventListener('storage', sync)
    }
  }, [])

  /** Applies a change to the latest stored save, so two open tabs can't spend the same coins. */
  const update = useCallback((change: (s: Save) => Save | null): boolean => {
    const next = change(load())
    if (next) store(next)
    setSave(next ?? load())
    return next !== null
  }, [])

  const actions = useMemo(() => ({
    buy: (pack: PackId, cards: Card[]) => update((s) => buyPack(s, PACKS[pack], cards, Date.now())),
    claim: () => update((s) => claimDaily(s, localDate())),
    claimMilestone: (id: string) => update((s) => claimMilestone(s, id)),
    finishMatch: (level: Level, outcome: Outcome) => update((s) => recordMatch(s, level, outcome, localDate())),
    enterPlayoff: (level: Level) => update((s) => enterPlayoff(s, level, Math.random)),
    kickOffPlayoff: () => update(kickOff),
    finishPlayoffGame: (score: [number, number]) => update((s) => finishGame(s, score, localDate(), Math.random)),
    forfeitPlayoff: () => update((s) => forfeitIfLeft(s, localDate(), Math.random)),
    abandonPlayoff: () => update((s) => abandon(s, localDate(), Math.random)),
    claimAllMilestones: () => update(claimAllMilestones),
    sell: (card: Card) => update((s) => sellSpare(s, card)),
    sellAll: () => update(sellAllSpares),
    setSlot: (id: SlotId, card: Card | null) => update((s) => ({ ...s, lineup: setSlot(s.lineup, id, card) })),
    pickBest: () => update((s) => ({ ...s, lineup: bestLineup(s.owned) })),
    /** Development only. */
    addTestCoins: () => update((s) => ({ ...s, coins: s.coins + 1000 })),
    /** Development only: spends every coin, to see the game when you're broke. */
    emptyWallet: () => update((s) => ({ ...s, coins: 0 })),
    /** Development only: makes the free pack ready now. */
    resetFreePack: () => update((s) => ({ ...s, lastFreePack: 0 })),
  }), [update])

  return { save, today, ...actions }
}
