import { useCallback, useEffect, useRef } from 'react'
import type { Card } from '../data/cards'

export interface BigPullProps {
  card: Card
  /** The face-down card in the row. */
  target: HTMLElement
  /** Turn the card over in the row. */
  onFlip: () => void
  /** The animation is finished and can be removed. */
  onDone: () => void
}

interface Timeline extends Pick<BigPullProps, 'onFlip' | 'onDone'> {
  flipAt: number
  endAt: number
  /** Extra moments, usually sounds, as [milliseconds, action]. */
  cues?: readonly (readonly [number, () => void])[]
}

/** Runs a big-pull animation's timeline. Returns a skip function; Enter, Space and Escape also skip. */
export function useBigPull(timeline: Timeline) {
  const latest = useRef(timeline)
  useEffect(() => { latest.current = timeline })
  const flipped = useRef(false)

  const flip = useCallback(() => {
    if (flipped.current) return
    flipped.current = true
    latest.current.onFlip()
  }, [])
  const skip = useCallback(() => {
    flip()
    latest.current.onDone()
  }, [flip])

  useEffect(() => {
    const { cues = [], flipAt, endAt } = latest.current
    const timers = [
      ...cues.map(([ms, fn]) => setTimeout(fn, ms)),
      setTimeout(flip, flipAt),
      setTimeout(skip, endAt),
    ]
    const key = (e: KeyboardEvent) => {
      if (e.repeat || !['Enter', ' ', 'Escape'].includes(e.key)) return
      e.preventDefault()
      skip()
    }
    addEventListener('keydown', key)
    return () => {
      timers.forEach(clearTimeout)
      removeEventListener('keydown', key)
    }
  }, [flip, skip])

  return skip
}
