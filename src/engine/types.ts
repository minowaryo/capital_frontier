// Core types for the Prototype 0.01 game engine (docs/rules.md).
// The engine is pure TypeScript: no React, no browser APIs, no Math.random().

export type SkillId = 'finance' | 'tech' | 'social'
export type JobId = 'clerk' | 'engineer' | 'analyst' | 'sales'
export type IndustryId = 'tech' | 'energy' | 'construction' | 'consumer'
export type NationId = 'novaria' | 'solania' | 'verdia'
export type OriginId = 'wealthy' | 'middle' | 'modest'
export type EconomyState = 'boom' | 'normal' | 'recession'
export type EventId =
  | 'ai_boom'
  | 'resource_crunch'
  | 'housing_heat'
  | 'rate_hike'
  | 'consumer_boom'
  | 'new_energy'
  | 'financial_crisis'
  | 'infra_plan'
  | 'chip_shortage'
  | 'tourism_boom'
  | 'carbon_tax'
  | 'trade_dispute'

export type Skills = Record<SkillId, number>
export type Prices = Record<IndustryId, number>
export type Holdings = Record<IndustryId, number>

/** An event whose omen has been shown and whose outcome is still pending. */
export interface ActiveEvent {
  eventId: EventId
  /** Age at which the omen was shown. */
  omenAge: number
  /** Number of time advances left until the outcome is resolved. */
  leadRemaining: number
  /** Outcome decided when the omen appears (world stream); hidden from the player. */
  outcomeIndex: number
  /** Outcome hinted at by the latest follow-up, or null before any follow-up. */
  clueIndex: number | null
}

export type NewsKind = 'omen' | 'followup' | 'result' | 'economy'

export interface NewsItem {
  kind: NewsKind
  text: string
  eventId?: EventId
  /** For results: the omen text this result belongs to. */
  omenText?: string
  /** For results: how many years ago the omen appeared. */
  yearsAgo?: number
  /** For results: whether the outcome was good or bad for prices overall. */
  tone?: 'up' | 'down' | 'mixed'
}

export interface PriceChange {
  before: number
  after: number
  /** Holdings at the time of the update. */
  held: number
}

/** What happened during the last ADVANCE_TIME, for the "result and reasons" view. */
export interface TurnReport {
  fromAge: number
  toAge: number
  salary: number
  pension: number
  dividends: number
  livingCost: number
  interest: number
  trainedSkill: SkillId | null
  economyBefore: EconomyState
  economyAfter: EconomyState
  priceChanges: Record<IndustryId, PriceChange>
  /** Sum of valuation change of the player's holdings during the price update. */
  holdingsPnl: number
  netWorthBefore: number
  netWorthAfter: number
}

/** An industry hit by an event modifier of at least the wave threshold (rules §12.2). */
export interface Wave {
  industryId: IndustryId
  /** Event modifier (not the realised price change). */
  modifier: number
  /** Shares held just before the resolving time advance. */
  held: number
}

/** A resolved event, kept for the prediction review on the result screen (rules §12.2). */
export interface EventRecord {
  eventId: EventId
  omenText: string
  outcomeText: string
  omenAge: number
  resolvedAge: number
  waves: Wave[]
}

export interface TurnRecord {
  age: number
  cash: number
  stockValue: number
  netWorth: number
  economy: EconomyState
}

export interface LifeLogEntry {
  age: number
  text: string
}

export interface WorldState {
  nationId: NationId
  economy: EconomyState
  prices: Prices
  activeEvents: ActiveEvent[]
  /** Omen history used for the "not within the last 3 turns" exclusion. */
  omenHistory: { eventId: EventId; age: number }[]
}

export interface PlayerState {
  originId: OriginId
  cash: number
  skills: Skills
  jobId: JobId
  holdings: Holdings
  /** Training reserved this turn; applied on ADVANCE_TIME (rules §4). */
  pendingTraining: SkillId | null
  changedJobThisTurn: boolean
}

export interface GameState {
  schemaVersion: 1
  rulesVersion: '0.01'
  /** Game seed; the world stream is derived from it. */
  seed: string
  /** Seed for the personal stream (birth, abilities). Defaults to `seed`. */
  personalSeed: string
  /** PRNG state for world-level randomness (economy, events, prices). */
  worldRng: number
  /** PRNG state for personal randomness (birth, abilities). */
  personalRng: number
  age: number
  finished: boolean
  world: WorldState
  player: PlayerState
  /** News visible during the current turn (results of last advance + current omens). */
  news: NewsItem[]
  lastReport: TurnReport | null
  history: TurnRecord[]
  lifeLog: LifeLogEntry[]
  eventRecords: EventRecord[]
}

export type Action =
  | { type: 'BUY_STOCK'; industryId: string; quantity: number }
  | { type: 'SELL_STOCK'; industryId: string; quantity: number }
  | { type: 'TRAIN_SKILL'; skillId: string }
  | { type: 'CHANGE_JOB'; jobId: string }
  | { type: 'ADVANCE_TIME' }

export type ErrorCode =
  | 'GAME_FINISHED'
  | 'UNKNOWN_INDUSTRY'
  | 'INVALID_QUANTITY'
  | 'INSUFFICIENT_CASH'
  | 'INSUFFICIENT_HOLDINGS'
  | 'UNKNOWN_SKILL'
  | 'SKILL_MAXED'
  | 'ALREADY_TRAINED'
  | 'UNKNOWN_JOB'
  | 'JOB_REQUIREMENT_NOT_MET'
  | 'ALREADY_CHANGED_JOB'
  | 'RETIRED'
  | 'SAME_JOB'

export interface ActionError {
  code: ErrorCode
  message: string
}

export type ActionResult = { ok: true; state: GameState } | { ok: false; error: ActionError }
