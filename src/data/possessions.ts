// Possessions, shops, lottery and startup stakes (docs/superpowers/specs/2026-12-05-possessions-and-life-events-min.md).
// Values are provisional and mirror the spec; rules.md takes them over once adopted.
import type { IndustryId, ShiftId, ShopId, SkillId, TrendId } from '../engine/types.ts'

// --- Home: living in an owned tile of the town (rules §16.4; tile prices are in town.ts) ---
/** Living cost multiplier while living in an owned tile (no rent). */
export const HOME_LIVING_MULTIPLIER = 0.75

// --- Work PC (spec §2) ---
export const PC_PRICE = 150
export const PC_TURNS = 3
export const PC_SIDE_MULTIPLIER = 1.3
export const PC_STUDY_XP = 1

// --- Shops (rules §15.3, kinds §15.3.1). Add a row to add a shop kind. ---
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
  /** Customer flow per active trend or shift (shifts use one value whatever the stage). */
  eraMultiplier: Partial<Record<TrendId | ShiftId, number>>
  recessionMultiplier: number
  closeRefundRate: number
  /** How much the tile's foot traffic moves the customers: 1 + trafficWeight × (traffic / 60 − 1) (rules §16.5.2). */
  trafficWeight: number
  /** Opening reputation and how it moves: +growStep at growHours or more, −shrinkStep at shrinkHours or less. */
  reputation: { start: number; min: number; max: number; growHours: number; growStep: number; shrinkHours: number; shrinkStep: number }
}

export const SHOPS: Record<ShopId, ShopDef> = {
  diner: {
    name: '小さな食堂',
    description: '町の小さな食堂。人と話すのが得意なほど客がつく。景気や流行の波をまともに受ける。',
    openingCost: 1000,
    fixedCostPerYear: 80,
    salesPerHour: 21,
    skill: 'social',
    salesPerSkill: 4,
    industry: 'consumer',
    industryLink: 0.5,
    eraMultiplier: { pandemic_wave: 0.5, rebound_boom: 1.4, consumer_era: 1.2, tourism_era: 1.2 },
    recessionMultiplier: 0.85,
    closeRefundRate: 0.3,
    trafficWeight: 0.5,
    reputation: { start: 1, min: 0.5, max: 2, growHours: 3, growStep: 0.1, shrinkHours: 1, shrinkStep: 0.1 },
  },
  grocery: {
    name: '町の食品店',
    description: '毎日の食べものを売る店。売上は堅いが大きくは伸びない。仕入れの目利き（金融）が効く。',
    openingCost: 1200,
    fixedCostPerYear: 80,
    salesPerHour: 35,
    skill: 'finance',
    salesPerSkill: 3,
    industry: 'consumer',
    industryLink: 0.2,
    eraMultiplier: { pandemic_wave: 1.15, consumer_era: 1.05, resource_shock: 0.95, aging: 0.95 },
    recessionMultiplier: 1,
    closeRefundRate: 0.5,
    trafficWeight: 0.4,
    reputation: { start: 1, min: 0.7, max: 1.5, growHours: 2, growStep: 0.05, shrinkHours: 0, shrinkStep: 0.05 },
  },
  online_shop: {
    name: 'ネットの雑貨店',
    description: '小さく始められるネットの店。技術が高いほど売れる。評判の振れが大きい。',
    openingCost: 400,
    fixedCostPerYear: 40,
    salesPerHour: 6,
    skill: 'tech',
    salesPerSkill: 4,
    industry: 'tech',
    industryLink: 0.5,
    eraMultiplier: { pandemic_wave: 1.4, rebound_boom: 0.9, consumer_era: 1.1, ai_winter: 0.85, ai_spread: 1.2 },
    recessionMultiplier: 0.9,
    closeRefundRate: 0.2,
    trafficWeight: 0,
    reputation: { start: 1, min: 0.3, max: 2.5, growHours: 2, growStep: 0.15, shrinkHours: 1, shrinkStep: 0.2 },
  },
  classroom: {
    name: '学び直しの教室',
    description: '大人が学び直しに来る教室。教える力（対人）がそのまま売上になる。時代が変わると人が集まる。',
    openingCost: 600,
    fixedCostPerYear: 60,
    salesPerHour: 3,
    skill: 'social',
    salesPerSkill: 6,
    industry: 'tech',
    industryLink: 0,
    eraMultiplier: {
      pandemic_wave: 0.8,
      rebound_boom: 1.1,
      financial_slump: 1.1,
      ai_winter: 0.9,
      ai_spread: 1.3,
      aging: 0.95,
    },
    recessionMultiplier: 1,
    closeRefundRate: 0.2,
    trafficWeight: 0.25,
    reputation: { start: 1, min: 0.5, max: 1.8, growHours: 4, growStep: 0.1, shrinkHours: 1, shrinkStep: 0.1 },
  },
  inn: {
    name: '小さな宿',
    description: '旅の人を泊める宿。開業は高いが建物は残る。観光や流行の波を大きく受ける。',
    openingCost: 3000,
    fixedCostPerYear: 240,
    salesPerHour: 38,
    skill: 'finance',
    salesPerSkill: 5,
    industry: 'consumer',
    industryLink: 0.5,
    eraMultiplier: {
      pandemic_wave: 0.3,
      rebound_boom: 1.5,
      consumer_era: 1.2,
      tourism_era: 1.5,
      resource_shock: 0.9,
      financial_slump: 0.8,
      ai_spread: 1.05,
    },
    recessionMultiplier: 0.75,
    closeRefundRate: 0.7,
    trafficWeight: 0.15,
    reputation: { start: 1, min: 0.5, max: 2, growHours: 3, growStep: 0.1, shrinkHours: 1, shrinkStep: 0.1 },
  },
  home_service: {
    name: '住まいの工務店',
    description: '家の修理や手入れを請け負う。技術が効く。建設や住宅の景気と一緒に動く。',
    openingCost: 800,
    fixedCostPerYear: 70,
    salesPerHour: 11,
    skill: 'tech',
    salesPerSkill: 5,
    industry: 'construction',
    industryLink: 0.5,
    eraMultiplier: {
      pandemic_wave: 0.9,
      consumer_era: 1.1,
      resource_shock: 1.15,
      financial_slump: 0.85,
      housing_slump: 0.8,
      construction_boom: 1.3,
      green_shift: 1.25,
      aging: 1.1,
    },
    recessionMultiplier: 0.85,
    closeRefundRate: 0.4,
    trafficWeight: 0.1,
    reputation: { start: 1, min: 0.5, max: 2, growHours: 3, growStep: 0.1, shrinkHours: 1, shrinkStep: 0.1 },
  },
  food_truck: {
    name: 'キッチンカー',
    description: '車で売り歩く小さな店。安く始められ、車は売れる。人の集まる場所と時代に乗る。',
    openingCost: 400,
    fixedCostPerYear: 50,
    salesPerHour: 20,
    skill: 'social',
    salesPerSkill: 4,
    industry: 'consumer',
    industryLink: 0.3,
    eraMultiplier: {
      pandemic_wave: 0.85,
      rebound_boom: 1.3,
      consumer_era: 1.2,
      tourism_era: 1.3,
      resource_shock: 0.85,
      construction_boom: 1.1,
    },
    recessionMultiplier: 0.95,
    closeRefundRate: 0.6,
    trafficWeight: 0,
    reputation: { start: 1, min: 0.6, max: 1.3, growHours: 2, growStep: 0.1, shrinkHours: 0, shrinkStep: 0.1 },
  },
}
/** Opening reputation bonus for those born into a shopkeeping family (capped at the shop's max). */
export const SHOPKEEPER_ORIGIN_REPUTATION_BONUS = 0.1
export const SHOP_IDS = Object.keys(SHOPS) as ShopId[]

// --- Growing the shops (rules §20.3). ---
/** Shops the player may run at once. */
export const SHOP_MAX = 3
/** People hired per shop. */
export const STAFF_PER_SHOP_MAX = 2
/** Shop hours one hired person works. */
export const STAFF_HOURS = 4
/** The ability a hired person works with. */
export const STAFF_SKILL = 3
/** A hired person's annual pay, added to the shop's fixed cost. */
export const STAFF_PAY_PER_YEAR = 90
/** Share of the best same-kind shop's reputation above the start that a new branch opens with (のれん分け). */
export const BRANCH_REPUTATION_SHARE = 0.5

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
