// The four pillars of a life: money, health, purpose, bonds (rules §17). Values mirror rules.md; change the doc first.
// The per-turn drift is a table so that another era can swap in its own rows later (era gacha idea, f1 §0.4).
import type { LifeEventId, PillarId, Pillars } from '../engine/types.ts'

export const PILLAR_IDS: readonly PillarId[] = ['health', 'purpose', 'bonds']
export const PILLAR_START: Pillars = { health: 70, purpose: 50, bonds: 40 }
export const PILLAR_MIN = 0
export const PILLAR_MAX = 100

/**
 * When a drift row applies in a time advance (rules §17.2). `always` applies every time; `otherwise` applies
 * when no other row of the same pillar did. Ages are the age at the start of the advance.
 */
export type DriftWhen =
  | 'always'
  | 'devoted'
  | 'age40'
  | 'age60'
  | 'overwork'
  | 'exercising'
  | 'livesFactory'
  | 'livesQuiet'
  | 'nearFactory'
  | 'nearOwnShop'
  | 'learning'
  | 'promoted'
  | 'unemployed'
  | 'overworkNoPromotion'
  | 'retiredIdle'
  | 'livingTogether'
  | 'dating'
  | 'networkTime'
  | 'partnerLocal'
  | 'partnerVenture'
  | 'partnerSteady'
  | 'townFigure'
  | 'childrenYoung'
  | 'childNear'
  | 'grandchildren'
  | 'otherwise'

export interface DriftRow {
  pillar: PillarId
  when: DriftWhen
  amount: number
}

/** Per time advance, added in this order, then clamped to 0–100 (rules §17.2). */
export const PILLAR_DRIFT: readonly DriftRow[] = [
  { pillar: 'health', when: 'age40', amount: -2 },
  { pillar: 'health', when: 'age60', amount: -2 },
  { pillar: 'health', when: 'overwork', amount: -4 },
  { pillar: 'health', when: 'exercising', amount: 3 },
  { pillar: 'health', when: 'livesFactory', amount: -2 },
  { pillar: 'health', when: 'livesQuiet', amount: 1 },
  // Living next to a factory, when the home itself is not one (rules §16.5.3).
  { pillar: 'health', when: 'nearFactory', amount: -1 },
  // Dating or living with a partner of each type (rules §19.3).
  { pillar: 'health', when: 'partnerSteady', amount: 2 },
  // Routine wears purpose down every turn (rules §17.2, v4).
  { pillar: 'purpose', when: 'always', amount: -2 },
  { pillar: 'purpose', when: 'learning', amount: 3 },
  { pillar: 'purpose', when: 'devoted', amount: 1 },
  { pillar: 'purpose', when: 'promoted', amount: 6 },
  { pillar: 'purpose', when: 'unemployed', amount: -6 },
  { pillar: 'purpose', when: 'overworkNoPromotion', amount: -3 },
  { pillar: 'purpose', when: 'retiredIdle', amount: -3 },
  { pillar: 'purpose', when: 'partnerVenture', amount: 2 },
  // The town figure (rules §20.2.4): 8 tiles or more and vigor 70 or more.
  { pillar: 'purpose', when: 'townFigure', amount: 1 },
  // A child under 20 at home (rules §20.4.3), however many.
  { pillar: 'purpose', when: 'childrenYoung', amount: 1 },
  { pillar: 'bonds', when: 'livingTogether', amount: 5 },
  { pillar: 'bonds', when: 'dating', amount: 2 },
  { pillar: 'bonds', when: 'networkTime', amount: 2 },
  { pillar: 'bonds', when: 'partnerLocal', amount: 2 },
  // Living next to one's own shop: the neighbours know you (rules §16.5.3).
  { pillar: 'bonds', when: 'nearOwnShop', amount: 1 },
  { pillar: 'bonds', when: 'townFigure', amount: 2 },
  // Family (rules §20.4.3): a child under 20, a grown child helping in the shop nearby, grandchildren.
  { pillar: 'bonds', when: 'childrenYoung', amount: 2 },
  { pillar: 'bonds', when: 'childNear', amount: 1 },
  { pillar: 'bonds', when: 'grandchildren', amount: 1 },
  { pillar: 'bonds', when: 'overwork', amount: -4 },
  { pillar: 'bonds', when: 'otherwise', amount: -2 },
]

/** Work hours from which a turn counts as overwork. */
export const OVERWORK_HOURS = 9
/** Study + side + shop hours that count as learning and making. */
export const LEARNING_HOURS = 2
/** Something to throw oneself into: shop hours or side hours from these. */
export const DEVOTED_SHOP_HOURS = 4
export const DEVOTED_SIDE_HOURS = 3
/** Network hours that count as time with people. */
export const NETWORK_TIME_HOURS = 2

// --- How the pillars change other things (rules §17.3) ---
/** Illness weight by health: below 20 ×2.5, below 40 ×1.5, 70 and above ×0.8. */
export const HEALTH_ILLNESS_WEIGHT: readonly { below: number; multiplier: number }[] = [
  { below: 20, multiplier: 2.5 },
  { below: 40, multiplier: 1.5 },
]
export const HEALTH_GOOD = 70
export const HEALTH_GOOD_ILLNESS_WEIGHT = 0.8
/** Below this health the work income is ×WEAK_WORK_MULTIPLIER. */
export const HEALTH_WEAK = 30
export const WEAK_WORK_MULTIPLIER = 0.9
/** From this many bonds, introductions and invitations come more often. */
export const BONDS_HIGH = 60
export const BONDS_HIGH_EVENTS: readonly LifeEventId[] = ['meet', 'mentor', 'startup_invite', 'shop_offer']
export const BONDS_HIGH_WEIGHT = 1.5
/** Below this many bonds, meetings are rarer. */
export const BONDS_LOW = 25
export const BONDS_LOW_MEET_WEIGHT = 0.5
/** Below this purpose, burnout can happen. */
export const PURPOSE_LOW = 25
/** From this purpose, a promotion needs 10% fewer career points (floored). */
export const PURPOSE_HIGH = 75
export const PURPOSE_HIGH_CAREER = 0.9

/** Title bands for the average of health, purpose and bonds over a life (rules §17.5). */
export const PILLAR_TITLE_MINS = [75, 55, 35, 0] as const
