// Possessions, shops, lottery and startup stakes (docs/superpowers/specs/2026-12-05-possessions-and-life-events-min.md).
// Values are provisional and mirror the spec; rules.md takes them over once adopted.
import type { IndustryId, ShiftId, ShopId, SkillId, TrendId } from '../engine/types.ts'

// --- Home (spec §2) ---
/** Home price = floor(HOME_BASE_PRICE × construction price / 100 × nation living-cost multiplier). */
export const HOME_BASE_PRICE = 1500
/** Living cost multiplier while owning a home (no rent). */
export const HOME_LIVING_MULTIPLIER = 0.75
/** Share of the home value lost when selling. */
export const HOME_SELL_FEE = 0.05

// --- Work PC (spec §2) ---
export const PC_PRICE = 150
export const PC_TURNS = 3
export const PC_SIDE_MULTIPLIER = 1.3
export const PC_STUDY_XP = 1

// --- Shops (spec §3). Add a row to add a shop kind. ---
export interface ShopDef {
  name: string
  description: string
  openingCost: number
  fixedCostPerYear: number
  /** Base yearly sales (after materials) per shop hour. */
  salesPerHour: number
  skill: SkillId
  salesPerSkill: number
  industry: IndustryId
  /** Customer flow × (1 + industryLink × the industry's event modifier resolved this turn). */
  industryLink: number
  eraMultiplier: Partial<Record<TrendId | ShiftId, number>>
  recessionMultiplier: number
  closeRefundRate: number
  reputation: { start: number; min: number; max: number; step: number; growHours: number; shrinkHours: number }
}

export const SHOPS: Record<ShopId, ShopDef> = {
  diner: {
    name: '小さな食堂',
    description: '町の小さな食堂。人と話すのが得意なほど客がつく。景気や流行の波をまともに受ける。',
    openingCost: 1000,
    fixedCostPerYear: 80,
    salesPerHour: 25,
    skill: 'social',
    salesPerSkill: 5,
    industry: 'consumer',
    industryLink: 0.5,
    eraMultiplier: { pandemic_wave: 0.5, rebound_boom: 1.4, consumer_era: 1.2, tourism_era: 1.2 },
    recessionMultiplier: 0.85,
    closeRefundRate: 0.3,
    reputation: { start: 1, min: 0.5, max: 2, step: 0.1, growHours: 3, shrinkHours: 1 },
  },
}
export const SHOP_IDS = Object.keys(SHOPS) as ShopId[]

// --- Lottery (spec §6). Expected return 45% of the stake. ---
export const LOTTERY_STAKES: readonly number[] = [10, 30, 100]
/** Prize tiers, checked in order against one roll (cumulative). */
export const LOTTERY_PRIZES: readonly { name: string; probability: number; multiplier: number }[] = [
  { name: '1等', probability: 0.0002, multiplier: 1000 },
  { name: '2等', probability: 0.002, multiplier: 50 },
  { name: '3等', probability: 0.02, multiplier: 5 },
  { name: '末等', probability: 0.1, multiplier: 0.5 },
]
/** Finance level at which the UI may show the expected return. */
export const LOTTERY_INSIGHT_MIN_FINANCE = 4
export const LOTTERY_EXPECTED_RETURN = 0.45

// --- Startup stake (spec §7.4). Expected value 0.975. ---
export const STARTUP_TURNS = 3
export const STARTUP_OUTCOMES = { big: { chance: 0.1, multiplier: 6 }, small: { chance: 0.25, multiplier: 1.5 } }
/** Network at which both success chances rise by STARTUP_NETWORK_BONUS. */
export const STARTUP_NETWORK_MIN = 50
export const STARTUP_NETWORK_BONUS = 0.03

// --- Partner (spec §7.3) ---
export const PARTNER_LIVING_MULTIPLIER = 1.5
export const PARTNER_PENSION_PER_YEAR = 60

// --- Life event frequency (spec §7.1) ---
export const SMALL_EVENT_CHANCE = 0.4
export const BIG_EVENT_BASE = 0.05
export const BIG_EVENT_PER_TURN = 0.03
export const BIG_EVENT_MAX = 0.3
/** Share of big events that become mega events. */
export const MEGA_EVENT_SHARE = 0.08
