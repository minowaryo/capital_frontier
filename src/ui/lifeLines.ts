import { LIFE_EVENT_TEXT } from '../data/lifeEventText.ts'
import { FLAG_TEXT } from '../data/linkText.ts'
import type { FlagId, GameState, LifeActionId, LifeEventEntry, LinkOrigin } from '../engine/types.ts'

/** One dot on a life line: an event (with the choice made), an action, or a mark left by a state. */
export interface LineDot {
  key: string
  age: number
  title: string
  /** The choice made at that event, when there was one. */
  choice: string | null
}

/** How an action reads as a dot on a line (rules §15.11 names, in the past tense). */
const ACTION_DOT: Record<LifeActionId, string> = {
  move: '引っ越した',
  seek_partner: '出会いを探した',
  propose: '一緒に暮らそうと言った',
  checkup: '健診を受けた',
  exercise: '運動を始めた',
  wish_child: '子どもを望んだ',
}

/** An event or an action that a mark made more likely, with where each mark came from. */
interface LineEnd {
  dot: LineDot
  links: FlagId[]
  origins: Partial<Record<FlagId, LinkOrigin>>
}

/**
 * Lines for the result screen (rules §15.12 「点と点が線になる」). Each event or action that a mark
 * made more likely is traced back to where the mark came from (fixed when it happened: `origins`),
 * and further back when that event itself was called by an earlier mark. Lines contained in a longer
 * line are dropped.
 */
export function lifeLines(game: GameState): LineDot[][] {
  const { lifeEvents, actionLinks } = game.player
  const ends: LineEnd[] = [
    ...lifeEvents.filter((e) => e.optionId !== null).map((e) => ({ dot: eventDot(e), links: e.links, origins: e.origins })),
    ...actionLinks.map((a) => ({ dot: actionDot(a.actionId, a.age), links: a.links, origins: a.origins })),
  ]
  const lines: LineDot[][] = []
  for (const end of ends) {
    for (const flagId of end.links) {
      const back = traceOrigin(game, flagId, end.origins[flagId], new Set())
      if (back) lines.push([...back, end.dot])
    }
  }
  return dropContained(lines).sort((a, b) => a[0].age - b[0].age)
}

/** Marks raised in this life, oldest first, with their names. */
export function marks(game: GameState): { id: FlagId; age: number; name: string }[] {
  return game.player.flags.map((f) => ({ id: f.id, age: f.age, name: FLAG_TEXT[f.id].name }))
}

function traceOrigin(game: GameState, flagId: FlagId, given: LinkOrigin | undefined, seen: Set<string>): LineDot[] | null {
  // Older saves and states without a recorded origin fall back to the flag's first raise.
  const flag = game.player.flags.find((f) => f.id === flagId)
  const origin: LinkOrigin | null = given ?? (flag ? { age: flag.age, eventId: flag.eventId, actionId: flag.actionId ?? null } : null)
  if (!origin) return null
  if (origin.actionId) return [actionDot(origin.actionId, origin.age)]
  const event = origin.eventId === null ? undefined : game.player.lifeEvents.find((e) => e.eventId === origin.eventId && e.age === origin.age)
  if (!event) return [{ key: `flag-${flagId}-${origin.age}`, age: origin.age, title: FLAG_TEXT[flagId].name, choice: null }]
  const key = entryKey(event)
  if (seen.has(key)) return [eventDot(event)]
  seen.add(key)
  // The origin event may itself have been called by an earlier mark: take the longest way back.
  let longest: LineDot[] = []
  for (const earlier of event.links) {
    const back = traceOrigin(game, earlier, event.origins[earlier], seen)
    if (back && back.length > longest.length) longest = back
  }
  return [...longest, eventDot(event)]
}

function eventDot(entry: LifeEventEntry): LineDot {
  const text = LIFE_EVENT_TEXT[entry.eventId]
  const choice = entry.optionId === null ? null : (text.options[entry.optionId]?.label ?? null)
  return { key: entryKey(entry), age: entry.age, title: text.title, choice }
}

function actionDot(actionId: LifeActionId, age: number): LineDot {
  return { key: `action-${actionId}-${age}`, age, title: ACTION_DOT[actionId], choice: null }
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
