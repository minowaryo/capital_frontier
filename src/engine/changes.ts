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
 * holdings, home, shop, partner, then new modifiers, flags and milestones. Use it on the states around a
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
  if ((a.home === null) !== (b.home === null)) out.push({ kind: 'home', owned: b.home !== null })
  const shopOf = (s: typeof a.shop) => s?.shopId ?? null
  if (shopOf(a.shop) !== shopOf(b.shop)) out.push({ kind: 'shop', from: shopOf(a.shop), to: shopOf(b.shop) })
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
