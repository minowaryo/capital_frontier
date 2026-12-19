// What a choice changed, for showing results at once (backlog P3-6). Pure: compares two states.
import type {
  FlagId,
  IndustryId,
  JobId,
  MilestoneId,
  ModifierTarget,
  Partner,
  ShopId,
  SkillId,
  GameState,
  PillarId,
  TileUse,
} from './types.ts'

/** One visible change between two states, in a fixed order (see `stateChanges`). */
export type Change =
  | { kind: 'cash'; delta: number }
  | { kind: 'skill'; skill: SkillId; delta: number }
  | { kind: 'network'; delta: number }
  | { kind: 'careerPoints'; delta: number }
  | { kind: 'job'; from: JobId; to: JobId }
  | { kind: 'holding'; industryId: IndustryId; delta: number }
  | { kind: 'home'; owned: boolean }
  | { kind: 'shop'; from: ShopId | null; to: ShopId | null }
  | { kind: 'partner'; from: Partner['status'] | null; to: Partner['status'] | null }
  | { kind: 'modifier'; target: ModifierTarget; multiplier: number; turns: number }
  | { kind: 'flag'; flag: FlagId }
  | { kind: 'milestone'; id: MilestoneId }

const SKILLS: readonly SkillId[] = ['finance', 'tech', 'social']

/**
 * The changes from `before` to `after` that a player can see: cash, skills, network, career points, job,
 * holdings, home, shop, partner, then new modifiers, flags and milestones. Changes to the town's tiles
 * are listed by `townChanges`. Use it on the states around a
 * single action (a life choice, a purchase); a time advance has its own report.
 */
export function stateChanges(before: GameState, after: GameState): Change[] {
  const a = before.player
  const b = after.player
  const out: Change[] = []
  const delta = (x: number, y: number) => y - x
  if (b.cash !== a.cash) out.push({ kind: 'cash', delta: delta(a.cash, b.cash) })
  for (const skill of SKILLS) {
    if (b.skills[skill] !== a.skills[skill]) out.push({ kind: 'skill', skill, delta: delta(a.skills[skill], b.skills[skill]) })
  }
  if (b.network !== a.network) out.push({ kind: 'network', delta: delta(a.network, b.network) })
  if (b.careerPoints !== a.careerPoints && b.jobId === a.jobId) {
    out.push({ kind: 'careerPoints', delta: delta(a.careerPoints, b.careerPoints) })
  }
  if (b.jobId !== a.jobId) out.push({ kind: 'job', from: a.jobId, to: b.jobId })
  for (const id of Object.keys(b.holdings) as IndustryId[]) {
    if (b.holdings[id] !== a.holdings[id]) out.push({ kind: 'holding', industryId: id, delta: delta(a.holdings[id], b.holdings[id]) })
  }
  const lives = (p: typeof a) => p.tiles.some((t) => t.use === 'live')
  if (lives(a) !== lives(b)) out.push({ kind: 'home', owned: lives(b) })

  // Shops opened and closed, by the tile they stand on (rules §20.3).
  for (const s of b.shops) if (!a.shops.some((x) => x.tileId === s.tileId)) out.push({ kind: 'shop', from: null, to: s.shopId })
  for (const s of a.shops) if (!b.shops.some((x) => x.tileId === s.tileId)) out.push({ kind: 'shop', from: s.shopId, to: null })
  const partnerOf = (p: Partner | null) => p?.status ?? null
  if (partnerOf(a.partner) !== partnerOf(b.partner)) {
    out.push({ kind: 'partner', from: partnerOf(a.partner), to: partnerOf(b.partner) })
  }
  // Modifiers are only added by a choice; any beyond the earlier list are new.
  for (const m of b.modifiers.slice(a.modifiers.length)) {
    out.push({ kind: 'modifier', target: m.target, multiplier: m.multiplier, turns: m.turnsLeft })
  }
  for (const f of b.flags) if (!a.flags.some((x) => x.id === f.id)) out.push({ kind: 'flag', flag: f.id })
  for (const m of after.milestones) {
    if (!before.milestones.some((x) => x.id === m.id)) out.push({ kind: 'milestone', id: m.id })
  }
  return out
}

/** A change to an owned tile of the town (rules §16). */
export type TownChange =
  /** Bought (from null), sold (to null) or put to another use. */
  | { kind: 'tile'; tileId: number; from: TileUse | null; to: TileUse | null }
  | { kind: 'tileDamage'; tileId: number; delta: number }

/** The changes to the player's tiles from `before` to `after`, by tile id. */
export function townChanges(before: GameState, after: GameState): TownChange[] {
  const a = before.player.tiles
  const b = after.player.tiles
  const out: TownChange[] = []
  const ids = [...new Set([...a, ...b].map((t) => t.tileId))].sort((x, y) => x - y)
  for (const tileId of ids) {
    const x = a.find((t) => t.tileId === tileId)
    const y = b.find((t) => t.tileId === tileId)
    if (x?.use !== y?.use) out.push({ kind: 'tile', tileId, from: x?.use ?? null, to: y?.use ?? null })
    if (x && y && x.damage !== y.damage) out.push({ kind: 'tileDamage', tileId, delta: y.damage - x.damage })
  }
  return out
}

/** A pillar that moved (rules §17). The reason is the action itself; a time advance lists its steps in the report. */
export interface PillarChange {
  kind: 'pillar'
  pillar: PillarId
  delta: number
}

const PILLARS: readonly PillarId[] = ['health', 'purpose', 'bonds']

/** How health, purpose and bonds moved from `before` to `after`. */
export function pillarChanges(before: GameState, after: GameState): PillarChange[] {
  return PILLARS.filter((id) => after.player.pillars[id] !== before.player.pillars[id]).map((id) => ({
    kind: 'pillar',
    pillar: id,
    delta: after.player.pillars[id] - before.player.pillars[id],
  }))
}
