// Core types for the game engine (docs/rules.md, Prototype 0.02).
// The engine is pure TypeScript: no React, no browser APIs, no Math.random().

export type SkillId = 'finance' | 'tech' | 'social'
/** Company jobs the player can choose (rules §5.1). */
export type CompanyJobId = 'clerk' | 'engineer' | 'analyst' | 'sales' | 'rnd' | 'planning'
/** Company jobs plus the non-selectable work states: unemployed and independent (rules §5.1, §10.3). */
export type JobId = CompanyJobId | 'unemployed' | 'independent'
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
  | 'pandemic'
  | 'aging_society'
  | 'new_station'
  | 'big_store'
  | 'lumistone'
  | 'new_route'
  | 'new_spring'
  | 'storm'
export type TrendId =
  | 'ai_winter'
  | 'financial_slump'
  | 'resource_shock'
  | 'housing_slump'
  | 'consumer_era'
  | 'green_shift'
  | 'tourism_era'
  | 'construction_boom'
  | 'pandemic_wave'
  | 'rebound_boom'
/** Permanent era shifts with stages (rules §9.2). */
export type ShiftId = 'ai_spread' | 'aging'
export type MilestoneId =
  | 'first_dividend'
  | 'rank_1'
  | 'rank_2'
  | 'rank_3'
  | 'networth_10k'
  | 'networth_50k'
  | 'fire'
  | 'waves_3'
  | 'dual_expert'
  | 'comeback'
  | 'home_owner'
  | 'shop_fame'
  | 'partner'
  | 'town_figure'
  | 'whole_town'
export type DecisionKind = 'layoff' | 'offer' | 'event'
/** Shop kinds (possessions spec §3). Data rows add more. */
export type ShopId = 'diner' | 'grocery' | 'online_shop' | 'classroom' | 'inn' | 'home_service' | 'food_truck'
export type AssetId = 'home' | 'pc' | ShopId
export type LifeEventId =
  | 'bonus'
  | 'meet'
  | 'workplace'
  | 'regulars'
  | 'competitor'
  | 'illness'
  | 'accident'
  | 'scam'
  | 'care'
  | 'inherit'
  | 'side_hit'
  | 'mentor'
  | 'home_deal'
  | 'shop_offer'
  | 'move_in'
  | 'startup_invite'
  | 'big_inherit'
  | 'mega_hit'
  | 'burnout'
  | 'big_catch'
  | 'poor_catch'
  | 'rockfall'
  | 'vein'
  | 'reunion'
  | 'checkup_flag'
  | 'local_role'
  | 'hobby_club'
  // People and family (rules §20.4)
  | 'partner_transfer'
  | 'partner_quarrel'
  | 'partner_dream'
  | 'partner_illness'
  | 'child'
  | 'child_path'
  | 'grandchild'
export type LifeEventSize = 'small' | 'big' | 'mega'
/** What a portfolio splits money into: the four industries and cash (rules §18). */
export type PortfolioKey = IndustryId | 'cash'
/** Percent per key, each a multiple of 10, summing to 100. */
export type PortfolioWeights = Record<PortfolioKey, number>
/**
 * Shares sold from the savings to pay for something the cash does not cover (rules §20.1): `drawn` is the sale
 * value before fees, so the cash grows by drawn − fee.
 */
export interface SavingsDraw {
  sales: { industryId: IndustryId; quantity: number; fee: number }[]
  drawn: number
  fee: number
}

/** One rebalance: shares bought (+) or sold (−) per industry, with the fees (rules §18.2). */
export interface RebalanceReport {
  trades: { industryId: IndustryId; quantity: number; fee: number }[]
  fee: number
  /**
   * Cash the trades brought back toward the reserve when the cash was below it: min(cash after, reserve) − cash
   * before, or 0 (rules §18.2). The rest of the sales follow the policy.
   */
  refill: number
}
/** The three pillars kept as values; money is the fourth (rules §17). */
export type PillarId = 'health' | 'purpose' | 'bonds'
/** Each pillar 0–100, an integer. */
export type Pillars = Record<PillarId, number>
/** One step of a pillar in a time advance and why (rules §17.2). `reason` is a DriftWhen of src/data/pillars.ts. */
export interface PillarStep {
  pillar: PillarId
  amount: number
  reason: string
}
/** Where the player lives (rules §15.11). */
export type RegionId = 'city' | 'suburb' | 'rural'
/** Districts of the home town's grid (rules §16.1). */
export type DistrictId = 'station' | 'shops' | 'homes' | 'factory' | 'outskirts' | 'vacant'
/** What the player does with an owned tile (rules §16.4). */
export type TileUse = 'none' | 'live' | 'rent' | 'shop'
export type TownOp =
  | 'buy'
  | 'sell'
  | 'live'
  | 'rent'
  | 'stop_rent'
  | 'repair'
  | 'repair_all'
  | 'shop'
  | 'close_shop'
  | 'accept_offer'
  | 'stand'
  | 'hire'
  | 'let_go'

/** Who holds a tile (rules §20.2.3): the player, the town's people or the rival. */
export type TileOwner = 'me' | 'town' | 'rival'
/** Self-chosen life actions (rules §15.11). */
export type LifeActionId = 'move' | 'seek_partner' | 'propose' | 'checkup' | 'exercise' | 'wish_child'
/** Marks left by choices that change later events (rules §15.12). */
export type FlagId =
  | 'mentored'
  | 'side_buzz'
  | 'shopkeeper'
  | 'sharp_eye'
  | 'cared'
  | 'local_roots'
  | 'city_network'
  | 'angel'
  | 'partnered'
  | 'fit'
  | 'met'
  | 'checked'

/** When a flag was first raised, and the life event that raised it (null for actions and states). */
export interface Flag {
  id: FlagId
  age: number
  eventId: LifeEventId | null
  /** The life action that raised it, when one did (checked: the checkup). */
  actionId?: LifeActionId
}

/** Where a link starts: the event that raised the flag, or the action, or neither for a state (rules §15.12). */
export interface LinkOrigin {
  age: number
  eventId: LifeEventId | null
  actionId: LifeActionId | null
}

/** A life action that ends a line (rules §15.12: a successful propose after `met`). */
export interface ActionLinkEntry {
  actionId: LifeActionId
  age: number
  links: FlagId[]
  /** Where each link starts, fixed when it happened. */
  origins: Partial<Record<FlagId, LinkOrigin>>
}

/** Health over a life, for the result screen (rules §15.12, backlog F-6). */
export interface HealthRecord {
  /** Time advances spent exercising. */
  exerciseTurns: number
  checkups: number
  illnesses: number
  accidents: number
}
/** What a temporary modifier multiplies (possessions spec §7.2). */
/** 'partner': the partner's income (rules §20.4.1). */
export type ModifierTarget = 'work' | 'study' | 'side' | 'partner'

export type Skills = Record<SkillId, number>
export type Prices = Record<IndustryId, number>
export type Holdings = Record<IndustryId, number>

/** How the 10 hours of each turn are spent (rules §4.0). */
export interface Plan {
  work: number
  study: number
  network: number
  side: number
  /** Hours running the shop (0 without a shop). */
  shop: number
  /** Skill that receives the study hours. */
  studyFocus: SkillId
}

/** An event whose omen has been shown and whose outcome is still pending. */
export interface ActiveEvent {
  eventId: EventId
  /** Age at which the omen was shown. */
  omenAge: number
  /** Number of time advances left until the outcome is resolved. */
  leadRemaining: number
  /** Outcome decided when the omen appears (world stream); hidden from the player. */
  outcomeIndex: number
  /** World-stream roll drawn at omen time, used to derive the player's clue (rules §10.1). */
  clueRoll: number
}

/** A clue the player has seen about a pending event (rules §10.1). Player-side information. */
export interface Clue {
  eventId: EventId
  omenAge: number
  /** Outcome the clue points at (may be wrong). */
  outcomeIndex: number
  source: 'followup' | 'rumor'
}

export interface ActiveTrend {
  trendId: TrendId
  /** Time advances left, including the current one. */
  turnsLeft: number
  startAge: number
}

/** A permanent era shift in progress (rules §9.2). Stages only move forward. */
export interface ActiveShift {
  shiftId: ShiftId
  /** 1-based stage index. */
  stage: number
  /** Time advances left until the next stage, or null at the last stage. */
  turnsToNext: number | null
  startAge: number
}

export type NewsKind = 'omen' | 'followup' | 'result' | 'economy' | 'trend' | 'shift' | 'rumor' | 'personal' | 'land'

export interface NewsItem {
  kind: NewsKind
  text: string
  eventId?: EventId
  trendId?: TrendId
  shiftId?: ShiftId
  /** For results / follow-ups / rumors: the omen text this item belongs to. */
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
  sideIncome: number
  dividends: number
  livingCost: number
  interest: number
  /** Skills that went up this turn. */
  skillUps: SkillId[]
  /** @deprecated kept for the 0.01 UI: first skill that went up, or null. */
  trainedSkill: SkillId | null
  /** Rank after this turn if it changed, else null. */
  promotedTo: number | null
  networkBefore: number
  networkAfter: number
  /** Partner's income (or partner pension) for these 3 years. */
  partnerIncome: number
  /** One statement per shop, in the order of `player.shops` (rules §20.3). */
  shops: ShopReport[]
  /** Rent received, each owned tile's change (rules §16.4.2) and the town events resolved (rules §16.6). */
  town: { rent: number; tiles: TileReport[]; events: TownEventReport[]; vigor: VigorReport; market: TownMarketReport }
  /** The dream's gates passed in this advance (indices) and whether its deadline stopped it here (rules §22.3). */
  dream: { passed: number[]; missed: boolean; rival: string[] }
  /** The rebalance at the end of the turn, or null without a portfolio policy (rules §18.2). */
  portfolio: RebalanceReport | null
  /** The pillars before and after the turn's drift, with each step and its reason (rules §17.2). */
  pillars: { before: Pillars; after: Pillars; steps: PillarStep[] }
  lottery: { stake: number; payout: number; prize: string | null } | null
  investment: { amount: number; payout: number; multiplier: number } | null
  /** Result of proposing this turn, or null when nobody proposed. */
  propose: { success: boolean } | null
  /** Cost of the exercise habit this turn (0 when not exercising). */
  exerciseCost: number
  /** Life event drawn at the end of this advance (waiting in `player.decision`), or null. */
  lifeEvent: LifeEventId | null
  /**
   * Cash effect of active trends and shifts over these 3 years: actual minus the same turn with
   * every era multiplier at 1 (rules §12.1 「時代の影響」). Positive = the era helped.
   */
  eraImpact: { salary: number; side: number; pension: number; living: number; total: number }
  economyBefore: EconomyState
  economyAfter: EconomyState
  priceChanges: Record<IndustryId, PriceChange>
  /** Sum of valuation change of the player's holdings during the price update. */
  holdingsPnl: number
  netWorthBefore: number
  netWorthAfter: number
  /** Net worth before and after, split into cash, stocks, town tiles and shops (rules §12.1 純資産の内訳). */
  worth: { before: WorthParts; after: WorthParts }
}

/** The four parts of net worth (rules §12.1). */
export interface WorthParts {
  cash: number
  stocks: number
  town: number
  shops: number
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
  /** Annual salary at the end of the turn (0 when retired). */
  salary: number
  rank: number
  jobId: JobId
}

export interface LifeLogEntry {
  /** 'self': the player's own choices and life; 'world': event outcomes and eras (for folding on screen). */
  kind: 'self' | 'world'
  age: number
  text: string
}

export interface DecisionOption {
  id: string
  /** False when the player does not meet the option's condition. */
  available: boolean
  /** Target job for job-related options. */
  jobId?: JobId
  /** The person met, for each candidate of a meeting (rules §19.2). */
  personId?: PersonId
}

/** A life choice that blocks ADVANCE_TIME until resolved (rules §10.3). */
export interface PendingDecision {
  kind: DecisionKind
  /** For offers: the best-paying job offered. For layoffs: the job lost. For events: the current job. */
  jobId: JobId
  options: DecisionOption[]
  /** For life events: which event, and its amount X (0 when the event has none). */
  eventId?: LifeEventId
  amount?: number
  /** Skill that the event's study effects go to, fixed when the event happens. */
  studyFocus?: SkillId
  /** Multiplier on the event's cash costs (an illness found by a checkup costs half). */
  costMultiplier?: number
  /** Flags that made this event more likely (rules §15.12). */
  links?: FlagId[]
}

/** A life event that happened, with the choice made (null while pending). */
export interface LifeEventEntry {
  eventId: LifeEventId
  /** Age the player reached when it happened. */
  age: number
  optionId: string | null
  /** Flags that made this event more likely (rules §15.12). */
  links: FlagId[]
  /** Where each link starts, fixed when the event happened (a later partner or checkup does not move it). */
  origins: Partial<Record<FlagId, LinkOrigin>>
  /** For gambles (scam: bite): whether the money came back. Absent otherwise. */
  outcome?: 'win' | 'lose'
}

export interface Modifier {
  target: ModifierTarget
  multiplier: number
  /** Time advances left, including the next one. */
  turnsLeft: number
}

/** A tile of the town the player owns (rules §16). */
export interface OwnedTile {
  /** Index in TOWN_LAYOUT: row × 6 + column. */
  tileId: number
  boughtAge: number
  /** Cash paid for it. */
  price: number
  /** 0–100 (rules §16.4). */
  damage: number
  use: TileUse
}

/** One owned tile over a time advance (rules §16.4.2). */
export interface TileReport {
  tileId: number
  rent: number
  damageBefore: number
  damageAfter: number
  priceBefore: number
  priceAfter: number
}

export interface OwnedShop {
  shopId: ShopId
  openedAge: number
  /** The owned tile the shop stands on (rules §16.5.1). */
  tileId: number
  /** Within the shop kind's range (rules §15.3.1). A branch's half share can leave a third decimal (backlog CX-5). */
  reputation: number
  /** People hired, 0 to STAFF_PER_SHOP_MAX together with `family` (rules §20.3). */
  staff: number
  /** Grown children helping in the shop: no pay, ability 4, in the same places as the hired (rules §20.4.3). */
  family: number
  /**
   * Opening order, counted up per life (rules §20.3): the shops after the stood one stay in this order. Missing in
   * saves from before backlog CX-3; their place in the list stands in for it.
   */
  seq?: number
}

/** A child of the player (rules §20.4.3). */
export interface Child {
  /** Index into CHILDREN (src/data/family.ts): the name and whether a son or a daughter. */
  nameIndex: number
  bornAge: number
  /** Chosen in the time advance the child turns 20; null before. */
  path: 'own_way' | 'help_shop' | null
  /** The tile of the shop the child helps in, null when not helping (or the shop closed). */
  shopTileId: number | null
}

/** A person who can become the partner (rules §19.2, src/data/people.ts). */
export type PersonId =
  | 'sou'
  | 'towa'
  | 'rena'
  | 'yuuri'
  | 'saku'
  | 'kanae'
  | 'gen'
  | 'ayame'
  | 'kaito'
  | 'sena'
  | 'nobu'
  | 'mio'
export type Gender = 'man' | 'woman'
/** What a partner values; shapes their income, the events and the pillars (rules §19.3). */
export type PartnerType = 'local' | 'venture' | 'steady'
/** Who the player wants to meet, chosen at the start of a life (rules §19.1). */
export type PartnerPreference = 'men' | 'women' | 'any'

/** The goal of a life, chosen at 20 (rules §22). */
export type DreamId = 'shopkeeper' | 'landlord' | 'family' | 'career' | 'investor' | 'freedom'

/** The life's dream and how far it got (rules §22). */
export interface Dream {
  id: DreamId
  /** The three offered at 20, the chosen one among them. */
  offered: DreamId[]
  /** Ages the gates were passed, in gate order; its length is the number passed. */
  gateAges: number[]
  /** Age a gate's deadline passed unmet; the dream stops there (rules §22.2). */
  missedAge: number | null
}

/** Who passed a dream gate first (rules §23.3). */
export type DreamRacer = 'me' | 'rival'

/** マコト, born the same year in the same town, chasing the player's dream (rules §23). */
export interface DreamRival {
  /** Planned age of each gate, drawn at 20; null: the rival will not reach it. Slips when the player passes first. */
  plan: (number | null)[]
  /** Ages the rival passed the gates, in gate order. */
  gateAges: number[]
  /** Age the rival's dream stopped at a gate's deadline (rules §23.2). */
  missedAge: number | null
  /** Who passed each gate first; null while neither has (rules §23.3). */
  first: (DreamRacer | null)[]
}

export interface Partner {
  status: 'dating' | 'living'
  /** Age at which the current status started. */
  since: number
  /** Partner's annual income while living together (fixed when moving in; some events move it, rules §20.4.1). */
  income: number
  /** Married when moving in (rules §20.4.2); absent counts as not married. */
  married?: boolean
  personId: PersonId
  type: PartnerType
}

/** A startup stake waiting for its result (possessions spec §7.4). `roll` is hidden from the UI. */
export interface Investment {
  amount: number
  investedAge: number
  turnsLeft: number
  roll: number
  /** Success chances (×6, ×1.5) fixed at investment time. */
  chances: { big: number; small: number }
}

/** Shop statement for one time advance (possessions spec §3). */
export interface ShopReport {
  shopId: ShopId
  tileId: number
  /** The shop's hours: the player's own if they stand in it, plus STAFF_HOURS per hired person (rules §20.3). */
  hours: number
  /** The player's own hours in the shop (0 unless they stand in it). */
  ownHours: number
  staff: number
  /** 3-year sales after materials, before fixed costs. */
  sales: number
  fixedCost: number
  profit: number
  reputationBefore: number
  reputationAfter: number
  /** Combined customer flow and the factors behind it. */
  flow: number
  /** 'traffic': the tile's foot traffic, id = its district (rules §16.5.2). */
  flowFactors: { source: 'trend' | 'shift' | 'economy' | 'event' | 'region' | 'traffic' | 'vigor' | 'rival' | 'land'; id: string; multiplier: number }[]
}

/** One era the player lived through, for 「あなたが生きた時代」 (rules §12.5). */
export interface EraRecord {
  kind: 'trend' | 'shift'
  id: TrendId | ShiftId
  startAge: number
  /** Age at which it ended, or null if it lasted to the end. */
  endAge: number | null
  /** Highest stage reached (shifts), 1 for trends. */
  stage: number
  /** Jobs the player held while it affected them. */
  jobIds: JobId[]
  /** Sum of this era's own cash effect on the player (actual minus without this era). */
  impact: number
}

export interface Milestone {
  id: MilestoneId
  age: number
}

export interface WorldState {
  nationId: NationId
  economy: EconomyState
  prices: Prices
  activeEvents: ActiveEvent[]
  trends: ActiveTrend[]
  shifts: ActiveShift[]
  /** Omen history used for the "not within the last 3 turns" exclusion. */
  omenHistory: { eventId: EventId; age: number }[]
  /** The town of the land the player lives in, changed by town events (rules §16.5–16.6). */
  town: TownState
  /**
   * The towns of the other lands (rules §21.3.1): their town events change them too, so a move finds the routes
   * and springs that came while away. The player's own land has no entry here.
   */
  otherTowns: Partial<Record<LandId, TownState>>
}

/** How a town event's outcome changes the town; it lasts for the rest of the life (rules §16.6). */
export type TownEffect =
  /** The planned site (`TownState.stationSite`) becomes a station tile (an owner keeps it). */
  | { kind: 'newStation' }
  /** Foot traffic of every tile of a district. */
  | { kind: 'traffic'; district: DistrictId; amount: number }
  /** Foot traffic of the tiles next to a tile of a district. */
  | { kind: 'nearTraffic'; district: DistrictId; amount: number }
  /** A district's base price. */
  | { kind: 'price'; district: DistrictId; multiplier: number }
  /** The town's vigor (rules §20.2.1). */
  | { kind: 'vigor'; amount: number; reason: VigorReason }
  /** Damage on the player's buildings in the land's coast column (the storm, rules §21.3.1). */
  | { kind: 'coastDamage'; amount: number }

/** Why the town's vigor moved (rules §20.2.1); the keys of VIGOR_REASON_TEXT. */
export type VigorReason =
  | 'neglected'
  | 'keptBuildings'
  | 'rival'
  | 'ownShops'
  | 'partnerLocal'
  | 'newStation'
  | 'newRoute'
  | 'newSpring'
  | 'bigStore'
  | 'lumistone'
  | 'epidemic'

/** The town's vigor over a time advance and why it moved. */
export interface VigorReport {
  before: number
  after: number
  steps: { reason: VigorReason; amount: number }[]
}

/** A town event resolved in a time advance and what it did to the player's tiles (rules §16.6). */
export interface TownEventReport {
  eventId: EventId
  outcomeIndex: number
  /** Tiles whose district changed (the new station), whoever owns them. */
  changedTiles: number[]
  /**
   * The player's tiles whose district, price or traffic the outcome moved, compared at the moment it resolved
   * (before this turn's stock prices move).
   */
  myTiles: {
    tileId: number
    districtBefore: DistrictId
    districtAfter: DistrictId
    priceBefore: number
    priceAfter: number
    trafficBefore: number
    trafficAfter: number
  }[]
  /** The player's tiles the outcome damaged (the storm), with the damage before and after. */
  damaged: { tileId: number; damageBefore: number; damageAfter: number }[]
}

/** What the world has done to the home town (rules §16.6). */
export interface TownState {
  /** District of each tile, row by row; starts as TOWN_LAYOUT and town events change it. */
  layout: DistrictId[]
  /** Foot traffic added to every tile of a district. */
  traffic: Partial<Record<DistrictId, number>>
  /** Foot traffic added to tiles next to a tile of a district (once, however many are next to it). */
  nearTraffic: Partial<Record<DistrictId, number>>
  /** Multiplier on a district's base price. */
  priceMultiplier: Partial<Record<DistrictId, number>>
  /**
   * Tile planned for the new station: a vacant tile drawn when the new_station omen appears, shown from then on;
   * null again once the outcome comes out, whether it opens or not (rules §16.6).
   */
  stationSite: number | null
  /**
   * The town's vigor, 0–100 (rules §20.2.1): moves with the player's buildings, shops and partner and with town
   * events, so it is personal state kept with the town; it never moves the world stream.
   */
  vigor: number
  /** Tiles the rival holds, at most RIVAL_MAX_TILES (rules §20.2.3). */
  rivalTiles: number[]
  /** Rival tiles with the rival's shop on them. */
  rivalShops: number[]
  /** The town's people's tiles for sale at their price until the next time advance. */
  listed: number[]
  /** The rival's offer for one of the player's tiles, until the next time advance; left alone, it is refused. */
  offer: { tileId: number; price: number } | null
}

/** What the town's market did in a time advance (rules §20.2.3). */
export interface TownMarketReport {
  /** Tiles the rival bought before the player could, in order; `stationSite` for the planned station. */
  rivalBought: { tileId: number; stationSite: boolean }[]
  /** The rival's shop opened after a refused offer, next to the player's tile `nearTileId`. */
  rivalShop: { tileId: number; nearTileId: number } | null
  /** The new offer, if one came. */
  offer: { tileId: number; price: number } | null
  listed: number[]
}

/** A tile's foot traffic and where it comes from (rules §16.5.3), for the town screen. */
export interface TrafficBreakdown {
  district: DistrictId
  /** The district's own traffic. */
  base: number
  /** From town events: the district's change plus being next to a district they changed. */
  event: number
  /** From the four tiles next to it, by district (station capped at +20). */
  neighbors: { district: DistrictId; amount: number }[]
  /** Station and shopping-street tiles ×0.7 while the pandemic wave lasts. */
  pandemic: boolean
  /** floor((base + event + neighbors) × pandemic), 0–100. */
  total: number
}

/** The land the player was born in (rules §21.1): it swaps the town's districts, layout and town events. */
export type LandId = 'town' | 'sea' | 'valley'

export interface PlayerState {
  originId: OriginId
  /** Drawn once at the start from its own stream (rules §21.1, §21.3.1); a move to another land changes it. */
  land: LandId
  /** The land born in; a move changes `land`, never this (rules §21.4, the result screen's other lands). */
  birthLand: LandId
  /** The age news of another land's town event arrived at: the next time advance's shop flow takes ×1.1 (rules §21.4). */
  landNewsAge: number | null
  /** The age poor_catch's 「移る」 was chosen at: a move to another land costs nothing this turn (rules §21.3). */
  freeLandMoveAge: number | null
  cash: number
  skills: Skills
  /** Study hours accumulated towards the next level of each skill. */
  studyXp: Skills
  jobId: JobId
  /** 0 一般, 1 主任, 2 課長, 3 部長 (rules §5). */
  rank: number
  /** Work hours accumulated in the current job. */
  careerPoints: number
  network: number
  plan: Plan
  holdings: Holdings
  clues: Clue[]
  decision: PendingDecision | null
  /** True from choosing to retrain until the next time advance ends: unemployed, double study XP. */
  retraining: boolean
  laidOffAt: number | null
  /** Highest rank ever reached and the job held then (kept even if a layoff resets the rank). */
  peakRank: number
  peakRankJobId: JobId
  /** Annual income (salary + side) just before the last layoff, for the comeback milestone. */
  preLayoffIncome: number | null
  /** @deprecated always null since 0.02 (training is done with study hours). */
  pendingTraining: SkillId | null
  changedJobThisTurn: boolean
  /** Sum of purchase prices (fees excluded) per industry; average-cost method on sale. */
  costBasis: Holdings
  /** Lifetime dividends received per industry (for the stock screen). */
  dividendsReceived: Holdings
  /** Tiles owned; any number since rules §20.2.2. */
  tiles: OwnedTile[]
  /**
   * The portfolio policy (rules §18), or null before the first SET_PORTFOLIO: null holds no stocks unless
   * the deprecated BUY_STOCK bought some, and is shown as 100% cash.
   */
  portfolio: PortfolioWeights | null
  /** Health, purpose and bonds now (rules §17). */
  pillars: Pillars
  /** The pillars at 20 and after each time advance, for the life averages (rules §17.5). */
  pillarHistory: Pillars[]
  /** Turns of PC use left (0 = none usable). */
  pcTurnsLeft: number
  /** Up to SHOP_MAX shops in the order opened, except that the first is the one the player stands in (rules §20.3). */
  shops: OwnedShop[]
  partner: Partner | null
  /** Children, oldest first (rules §20.4.3). */
  children: Child[]
  /** Grandchildren born (rules §20.4.3). */
  grandchildren: number
  /** Fixed at the start of the life (rules §19.1). */
  partnerPreference: PartnerPreference
  /** The life's goal, chosen at 20 (rules §22). */
  dream: Dream
  /** Everyone the player has dated; they are not met again (rules §19.2). */
  pastPartners: PersonId[]
  modifiers: Modifier[]
  investment: Investment | null
  /** Lottery stake bought this turn (0 = none). */
  lotteryStake: number
  /** Time advances since the last big life event. */
  turnsSinceBigEvent: number
  /** Lifetime luck record (possessions spec §6). */
  luck: { lotteryStaked: number; lotteryWon: number; invested: number; investReturned: number }
  region: RegionId
  /** Time advances lived in the current region. */
  regionTurns: number
  /** Life actions taken this turn (each at most once per turn). */
  actionsThisTurn: LifeActionId[]
  /** Time advances left before proposing again after a refusal. */
  proposeWait: number
  /** Time advances left under the last checkup. */
  checkupTurnsLeft: number
  exercising: boolean
  /** Consecutive time advances spent exercising. */
  exerciseTurns: number
  /** Every life event so far, oldest first. */
  lifeEvents: LifeEventEntry[]
  /** Flags raised so far, in order (state flags stay listed after the state ends; see `activeFlags`). */
  flags: Flag[]
  /**
   * Hidden roll drawn with the pending life event (decides a startup stake). Engine-only:
   * the UI must never show it (rules §15.10); use `investmentView` for display.
   */
  eventRoll: number | null
  /** Time advances left with a raised offer chance after exposing a scam. */
  sharpEyeTurnsLeft: number
  /** Time advances left with a lower illness weight after a lasting exercise habit ended. */
  fitTurnsLeft: number
  /** Age at the latest checkup, null before the first. */
  checkupAge: number | null
  /** Successful actions that end a line (rules §15.12). */
  actionLinks: ActionLinkEntry[]
  health: HealthRecord
}

export interface GameState {
  schemaVersion: 2
  rulesVersion: '0.02'
  /** Game seed; the world stream is derived from it. */
  seed: string
  /** Seed for the personal stream (birth, abilities, personal events). Defaults to `seed`. */
  personalSeed: string
  /** PRNG state for world-level randomness (economy, events, trends, prices). */
  worldRng: number
  /** PRNG state for personal randomness (birth, abilities, layoffs, offers). */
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
  eras: EraRecord[]
  milestones: Milestone[]
  /** The same-year rival chasing the same dream (rules §23). */
  dreamRival: DreamRival
}

export type Action =
  /** @deprecated refused once a portfolio is set (rules §18); goes away with the old market screen. */
  | { type: 'BUY_STOCK'; industryId: string; quantity: number }
  /** @deprecated refused once a portfolio is set (rules §18). */
  | { type: 'SELL_STOCK'; industryId: string; quantity: number }
  | { type: 'SET_PORTFOLIO'; weights: Record<string, number> }
  | {
      type: 'SET_PLAN'
      plan: { work: number; study: number; network: number; side: number; shop?: number; studyFocus: string }
    }
  | { type: 'BUY_ASSET'; assetId: string }
  | { type: 'SELL_ASSET'; assetId: string }
  | { type: 'BUY_LOTTERY'; stake: number }
  /** `shopId` for op 'shop'. */
  | { type: 'TOWN_ACTION'; tileId: number; op: string; shopId?: string }
  /** `option`: the region for move, 'start' / 'stop' for exercise. */
  | { type: 'LIFE_ACTION'; actionId: string; option?: string }
  | { type: 'CHANGE_JOB'; jobId: string }
  /** `jobId` picks the job when accepting an offer with several options. */
  /** `jobId` picks among offers, `personId` among the people of a meeting. */
  | { type: 'RESOLVE_DECISION'; optionId: string; jobId?: string; personId?: string }
  /** @deprecated returns DEPRECATED since 0.02. */
  | { type: 'TRAIN_SKILL'; skillId: string }
  | { type: 'ADVANCE_TIME' }

export type ErrorCode =
  | 'GAME_FINISHED'
  | 'UNKNOWN_INDUSTRY'
  | 'INSUFFICIENT_CASH'
  | 'UNKNOWN_SKILL'
  | 'INVALID_PLAN'
  | 'SIDE_LOCKED'
  | 'UNKNOWN_JOB'
  | 'JOB_REQUIREMENT_NOT_MET'
  | 'ALREADY_CHANGED_JOB'
  | 'RETIRED'
  | 'SAME_JOB'
  | 'RETRAINING'
  | 'NO_DECISION'
  | 'UNKNOWN_OPTION'
  | 'OPTION_UNAVAILABLE'
  | 'DECISION_PENDING'
  | 'DEPRECATED'
  | 'INVALID_WEIGHTS'
  | 'SHOP_LOCKED'
  | 'UNKNOWN_ASSET'
  | 'ASSET_LIMIT'
  | 'NOT_OWNED'
  | 'NOT_SELLABLE'
  | 'ALREADY_BOUGHT'
  | 'INVALID_STAKE'
  | 'UNKNOWN_ACTION'
  | 'ALREADY_DONE'
  | 'ACTION_UNAVAILABLE'
  | 'HOME_OWNED'
  | 'UNKNOWN_TILE'
  | 'ALREADY_OWNED'
  | 'TILE_LIMIT'
  | 'JUST_BOUGHT'
  | 'NO_BUILDING'
  | 'TILE_OWNED'
  | 'UNKNOWN_OP'
  | 'UNKNOWN_REGION'
  | 'SAME_REGION'
  | 'SAME_LAND'

export interface ActionError {
  code: ErrorCode
  message: string
}

export type ActionResult = { ok: true; state: GameState } | { ok: false; error: ActionError }
