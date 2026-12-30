// Browser storage that falls back to memory when it's blocked or full, so the game
// still works for the visit; it just won't be remembered afterwards.
const memory = new Map<string, string>()

export function readItem(key: string): string | null {
  const held = memory.get(key)
  if (held !== undefined) return held
  try {
    return localStorage.getItem(key)
  } catch {
    return null
  }
}

export function writeItem(key: string, value: string) {
  try {
    localStorage.setItem(key, value)
    memory.delete(key)
  } catch {
    memory.set(key, value)
  }
}
