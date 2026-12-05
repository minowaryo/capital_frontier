import { LIFE_EVENT_TEXT } from '../data/lifeEventText.ts'
import { FLAG_TEXT } from '../data/linkText.ts'
import type { Flag, FlagId, GameState, LifeEventEntry } from '../engine/types.ts'

/** One dot on a life line: an event (with the choice made) or a mark left by an action or a state. */
export interface LineDot {
  key: string
  age: number
  title: string
  /** The choice made at that event, when there was one. */
  choice: string | null
}

/**
 * Lines for the result screen (rules §15.12 「点と点が線になる」). Each later event that a mark made
 * more likely is traced back to where the mark came from, and further back when that event itself was
 * called by an earlier mark. Lines contained in a longer line are dropped.
 */
export function lifeLines(game: GameState): LineDot[][] {
  const { lifeEvents, flags } = game.player
  const lines: LineDot[][] = []
  for (const entry of lifeEvents) {
    if (entry.optionId === null) continue
    for (const flagId of entry.links) {
      const back = traceFlag(flagId, flags, lifeEvents, new Set())
      if (back) lines.push([...back, eventDot(entry)])
    }
  }
  return dropContained(lines).sort((a, b) => a[0].age - b[0].age)
}

/** Marks raised in this life, oldest first, with their names. */
export function marks(game: GameState): { id: FlagId; age: number; name: string }[] {
  return game.player.flags.map((f) => ({ id: f.id, age: f.age, name: FLAG_TEXT[f.id].name }))
}

function traceFlag(flagId: FlagId, flags: Flag[], events: LifeEventEntry[], seen: Set<string>): LineDot[] | null {
  const flag = flags.find((f) => f.id === flagId)
  if (!flag) return null
  const origin = flag.eventId === null ? undefined : events.find((e) => e.eventId === flag.eventId && e.age === flag.age)
  if (!origin) return [{ key: `flag-${flag.id}`, age: flag.age, title: FLAG_TEXT[flag.id].name, choice: null }]
  const key = entryKey(origin)
  if (seen.has(key)) return [eventDot(origin)]
  seen.add(key)
  // The origin event may itself have been called by an earlier mark: take the longest way back.
  let longest: LineDot[] = []
  for (const earlier of origin.links) {
    const back = traceFlag(earlier, flags, events, seen)
    if (back && back.length > longest.length) longest = back
  }
  return [...longest, eventDot(origin)]
}

function eventDot(entry: LifeEventEntry): LineDot {
  const text = LIFE_EVENT_TEXT[entry.eventId]
  const choice = entry.optionId === null ? null : (text.options[entry.optionId]?.label ?? null)
  return { key: entryKey(entry), age: entry.age, title: text.title, choice }
}

const entryKey = (e: LifeEventEntry) => `${e.eventId}-${e.age}`

function dropContained(lines: LineDot[][]): LineDot[][] {
  const sig = (line: LineDot[]) => `|${line.map((d) => d.key).join('|')}|`
  const sigs = lines.map(sig)
  return lines.filter((_line, i) => {
    const s = sigs[i]
    // Keep the first of identical lines; drop a line that sits inside a longer one.
    return !sigs.some((other, j) => (other === s ? j < i : other.includes(s)))
  })
}
