// Self-chosen life actions and regions (rules §15.11). Values mirror rules.md; change the doc first.
import type { LifeActionId, LifeEventId, OriginId, RegionId } from '../engine/types.ts'

export interface RegionDef {
  name: string
  description: string
  livingCostMultiplier: number
  /** Multiplies the salary of company jobs. */
  salaryMultiplier: number
  homePriceMultiplier: number
  shopFlowMultiplier: number
  shopFixedCostMultiplier: number
  /** Multiplies a life event's weight among its candidates. */
  eventWeight: Partial<Record<LifeEventId, number>>
}

export const REGIONS: Record<RegionId, RegionDef> = {
  city: {
    name: '都心',
    description: '仕事も人も多い。家賃も物価も高い。',
    livingCostMultiplier: 1.4,
    salaryMultiplier: 1.25,
    homePriceMultiplier: 1.5,
    shopFlowMultiplier: 1.2,
    shopFixedCostMultiplier: 1.5,
    eventWeight: { meet: 1.5, mentor: 1.5, startup_invite: 1.5 },
  },
  suburb: {
    name: '郊外',
    description: '都心に通える住宅地。暮らしも稼ぎもほどほど。',
    livingCostMultiplier: 1,
    salaryMultiplier: 1,
    homePriceMultiplier: 1,
    shopFlowMultiplier: 1,
    shopFixedCostMultiplier: 1,
    eventWeight: {},
  },
  rural: {
    name: '地方',
    description: '暮らしは安く、家も店も持ちやすい。稼ぎと出会いは少なめ。',
    livingCostMultiplier: 0.7,
    salaryMultiplier: 0.85,
    homePriceMultiplier: 0.6,
    shopFlowMultiplier: 0.8,
    shopFixedCostMultiplier: 0.6,
    eventWeight: { home_deal: 1.5, shop_offer: 1.5, meet: 0.7, startup_invite: 0.7 },
  },
}
export const REGION_IDS = Object.keys(REGIONS) as RegionId[]

/** Region at birth: wealthy → city, engineers → suburb, shopkeepers → rural (rules §15.11). */
export const ORIGIN_REGION: Record<OriginId, RegionId> = { wealthy: 'city', middle: 'suburb', modest: 'rural' }

export const LIFE_ACTION_IDS: readonly LifeActionId[] = ['move', 'seek_partner', 'propose', 'checkup', 'exercise', 'wish_child']

// --- move ---
export const MOVE_COST = 300
/** Share of the network lost when moving (floored). */
export const MOVE_NETWORK_LOSS = 0.2

// --- seek_partner ---
export const SEEK_PARTNER_COST = 50
/** Seeking a partner is possible below this age. */
export const SEEK_PARTNER_MAX_AGE = 60

// --- propose ---
export const PROPOSE_COST = 300
export const PROPOSE_BASE_CHANCE = 0.6
export const PROPOSE_CHANCE_PER_SOCIAL = 0.05
export const PROPOSE_MAX_CHANCE = 0.95
/** Time advances of dating needed before proposing. */
export const PROPOSE_MIN_DATING_TURNS = 1
/** After a refusal, proposing again waits this many time advances. */
export const PROPOSE_RETRY_TURNS = 1

// --- checkup ---
export const CHECKUP_COST = 100
export const CHECKUP_TURNS = 2
export const CHECKUP_ILLNESS_WEIGHT = 0.3
/** Multiplies the cash costs of an illness found during a checkup period. */
export const CHECKUP_ILLNESS_COST = 0.5

// --- exercise ---
export const EXERCISE_COST_PER_TURN = 60
/** Weight multiplier for illness and accident while exercising. */
export const EXERCISE_WEIGHT = 0.6

// --- wish_child (rules §22.5) ---
/** Cash cost of welcoming a child by the player's own wish; the child then raises the living cost (rules §20.4.3). */
export const WISH_CHILD_COST = 200

// --- repeats of life events (rules §15.7.1, R-3) ---
export const LIFE_EVENT_MAX_PER_LIFE = 2
/** An event is not a candidate for this many time advances after it happened. */
export const LIFE_EVENT_COOLDOWN_TURNS = 2
