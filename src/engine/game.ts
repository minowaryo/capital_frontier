// Pure game engine (Prototype 0.02). See docs/rules.md for every rule referenced here.
import {
  CLUE_ACCURACY_BASE,
  CLUE_ACCURACY_NETWORK_BONUS,
  DEBT_INTEREST_RATE,
  DEFAULT_PLAN,
  ECONOMY,
  ECONOMY_ORDER,
  END_AGE,
  EVENT_IDS,
  EVENTS,
  FEE_BASE,
  PORTFOLIO_RESERVE_YEARS,
  PORTFOLIO_STEP,
  FEE_DISCOUNT_PER_FINANCE,
  FULL_TIME_HOURS,
  INDEPENDENT_MIN_TECH,
  INDEPENDENT_SIDE_MULTIPLIER,
  INDUSTRIES,
  INDUSTRY_IDS,
  INITIAL_SKILL_POINTS,
  JOB_IDS,
  JOBS,
  LIFE_TITLES,
  LIVING_COST_PER_YEAR,
  MARKET_VIEW_MIN_FINANCE,
  MAX_ACTIVE_EVENTS,
  NATION_IDS,
  NATIONS,
  NETWORK_DECAY,
  NETWORK_GAIN_BASE,
  NETWORK_GAIN_PER_SOCIAL,
  NETWORK_MAX,
  OFFER_NETWORK_DIVISOR,
  OMEN_COOLDOWN_TURNS,
  OMEN_MAX_PER_LIFE,
  OMEN_PROBABILITY,
  ORIGIN_IDS,
  ORIGINS,
  PENSION_PER_YEAR,
  PRICE_CHANGE_MAX,
  PRICE_CHANGE_MIN,
  RANKS,
  RECESSION_LAYOFF_RISK,
  RETIREMENT_AGE,
  RUMOR_MIN_NETWORK,
  SHIFTS,
  SIDE_MIN_TECH,
  SIDE_PER_HOUR_BASE,
  SIDE_PER_HOUR_PER_TECH,
  SKILL_IDS,
  SKILL_MAX,
  SKILLS,
  START_AGE,
  STUDY_XP_PER_LEVEL,
  TIME_PER_TURN,
  TRAINING_COST_PER_LEVEL,
  TRENDS,
  WAVE_THRESHOLD,
  YEARS_PER_TURN,
  type EraEffect,
} from '../data/rules.ts'
import { LIFE_EVENT_IDS, LIFE_EVENTS, type EventContext, type EventEffect } from '../data/lifeEvents.ts'
import { LIFE_EVENT_TEXT } from '../data/lifeEventText.ts'
import { pillarTitle } from '../data/pillarText.ts'
import { LAND_TEXT, landEventWords, otherLandNewsLine, type OtherLandNewsId } from '../data/landText.ts'
import { townEventLine } from '../data/townEventText.ts'
import { ALL_TILES_LINE, type SiteEventId, rivalBoughtLine, rivalOfferAcceptedLine, rivalShopOpenedLine, TOWN_FACE_LINE } from '../data/pathsText.ts'
import {
  BONDS_HIGH,
  BONDS_HIGH_EVENTS,
  BONDS_HIGH_WEIGHT,
  BONDS_LOW,
  BONDS_LOW_MEET_WEIGHT,
  DEVOTED_SHOP_HOURS,
  DEVOTED_SIDE_HOURS,
  HEALTH_GOOD,
  HEALTH_GOOD_ILLNESS_WEIGHT,
  HEALTH_ILLNESS_WEIGHT,
  HEALTH_WEAK,
  LEARNING_HOURS,
  NETWORK_TIME_HOURS,
  OVERWORK_HOURS,
  PILLAR_DRIFT,
  PILLAR_IDS,
  PILLAR_MAX,
  PILLAR_MIN,
  PILLAR_START,
  PURPOSE_HIGH,
  PURPOSE_HIGH_CAREER,
  WEAK_WORK_MULTIPLIER,
  type DriftWhen,
} from '../data/pillars.ts'
import {
  BOUGHT_DAMAGE,
  DAMAGE_MAX,
  DAMAGE_PER_TURN,
  DISTRICTS,
  MOVE_IN_TOWN_COST,
  NEIGHBOR_STATION_MAX,
  NEIGHBOR_TRAFFIC,
  PANDEMIC_DISTRICTS,
  PANDEMIC_TRAFFIC,
  RENT_PER_TURN,
  REPAIR_DIVISOR,
  SHOP_OFFER_BASE,
  SHOP_OFFER_TILE_SHARE,
  ASK_OWNER_MULTIPLIER,
  LISTED_PER_TURN,
  MARKET_DRAWS,
  OFFER_CHANCE,
  OFFER_MULTIPLIER,
  OWN_TILE_SHOP_FIXED_COST,
  RIVAL_MAX_TILES,
  RIVAL_PREBUY_CHANCE,
  RIVAL_PRICE_MULTIPLIER,
  RIVAL_SHOP_FLOW,
  RIVAL_SITE_CHANCE,
  RIVAL_SITE_FIRST_CHANCE,
  RIVAL_START_DISTRICTS,
  TOWN_FIGURE_TILES,
  TOWN_FIGURE_VIGOR,
  VIGOR_EPIDEMIC,
  VIGOR_KEPT_DAMAGE_BELOW,
  VIGOR_MAX,
  VIGOR_MIN,
  VIGOR_MULTIPLIER_BASE,
  VIGOR_MULTIPLIER_SLOPE,
  VIGOR_PARTNER_LOCAL,
  VIGOR_KEPT_BUILDINGS_PER_POINT,
  VIGOR_SHOP_SHARE,
  VIGOR_PER_NEGLECTED_BUILDING,
  VIGOR_RIVAL_TILES_PER_POINT,
  VIGOR_PER_SHOP,
  VIGOR_START,
  SHOP_TRAFFIC_BASE,
  TILE_SELL_FEE,
  TOWN_HEIGHT,
  TOWN_LAYOUT,
  TOWN_WIDTH,
  TRAFFIC_MAX,
  TRAFFIC_MIN,
  TRAFFIC_PRICE_OFFSET,
  VALUE_DAMAGE_DIVISOR,
} from '../data/town.ts'
import {
  ANGEL_NETWORK_BONUS,
  FIT_AFTER_TURNS,
  FIT_ILLNESS_WEIGHT,
  FIT_TURNS,
  LINE_ONLY_LINKS,
  LINK_WEIGHTS,
  OPTION_FLAGS,
  PARTNERED_MOVE_COST,
  REGION_FLAG_TURNS,
  SHARP_EYE_OFFER_MULTIPLIER,
  SHARP_EYE_TURNS,
} from '../data/links.ts'
import {
  CHECKUP_COST,
  CHECKUP_ILLNESS_COST,
  CHECKUP_ILLNESS_WEIGHT,
  CHECKUP_TURNS,
  EXERCISE_COST_PER_TURN,
  EXERCISE_WEIGHT,
  LIFE_ACTION_IDS,
  LIFE_EVENT_COOLDOWN_TURNS,
  LIFE_EVENT_MAX_PER_LIFE,
  MOVE_COST,
  MOVE_NETWORK_LOSS,
  ORIGIN_REGION,
  PROPOSE_BASE_CHANCE,
  PROPOSE_CHANCE_PER_SOCIAL,
  PROPOSE_COST,
  PROPOSE_MAX_CHANCE,
  PROPOSE_MIN_DATING_TURNS,
  PROPOSE_RETRY_TURNS,
  REGIONS,
  SEEK_PARTNER_COST,
  SEEK_PARTNER_MAX_AGE,
  WISH_CHILD_COST,
} from '../data/lifeActions.ts'
import {
  BIG_EVENT_BASE,
  BIG_EVENT_MAX,
  BIG_EVENT_PER_TURN,
  HOME_LIVING_MULTIPLIER,
  LOTTERY_PRIZES,
  LOTTERY_STAKES,
  MEGA_EVENT_SHARE,
  PARTNER_LIVING_MULTIPLIER,
  PARTNER_PENSION_PER_YEAR,
  PC_PRICE,
  PC_SIDE_MULTIPLIER,
  PC_STUDY_XP,
  PC_TURNS,
  BRANCH_REPUTATION_SHARE,
  SHOP_MAX,
  SHOPKEEPER_ORIGIN_REPUTATION_BONUS,
  SHOPS,
  SMALL_EVENT_CHANCE,
  STAFF_HOURS,
  STAFF_PAY_PER_YEAR,
  STAFF_PER_SHOP_MAX,
  STAFF_SKILL,
  STARTUP_NETWORK_BONUS,
  STARTUP_NETWORK_MIN,
  STARTUP_OUTCOMES,
  STARTUP_TURNS,
} from '../data/possessions.ts'
import { PARTNER_TYPE_IDS, PARTNER_TYPES, PEOPLE, PERSON_AGE_BASE, PERSON_AGE_MIN, PERSON_IDS } from '../data/people.ts'
import { LAND_EVENT_WEIGHTS, LAND_IDS, LANDS, OTHER_LAND_NEWS_EVENTS, OTHER_LAND_NEWS_FLOW } from '../data/lands.ts'
import {
  CHILD_AGE_MAX,
  CHILD_AGE_MIN,
  CHILD_GROWN_AGE,
  CHILD_LIVING_SHARE,
  CHILD_SHOP_SKILL,
  CHILDREN,
  CHILDREN_MAX,
} from '../data/family.ts'
import { childName } from '../data/lifeEventText.ts'
import { DREAM_DEADLINES, DREAM_IDS, DREAM_OFFERS, DREAMS, ORIGIN_DREAM, type DreamNeed } from '../data/dreams.ts'
import { DREAM_RIVAL_NAME, RIVAL_GATE_AGES, RIVAL_SETBACK_YEARS, RIVAL_STOP_CHANCE } from '../data/rival.ts'
import { hashSeed, Rng } from './rng.ts'
import type {
  Dream,
  DreamId,
  DreamRival,
  OriginId,
  Child,
  WorthParts,
  Action,
  ActionError,
  ActionResult,
  ActiveEvent,
  ActiveTrend,
  Clue,
  CompanyJobId,
  DistrictId,
  EraRecord,
  ErrorCode,
  EventId,
  FlagId,
  GameState,
  Holdings,
  IndustryId,
  JobId,
  LandId,
  LifeActionId,
  LifeEventId,
  LifeEventSize,
  LinkOrigin,
  MilestoneId,
  OwnedTile,
  TownEffect,
  TownEventReport,
  TrafficBreakdown,
  PartnerPreference,
  PartnerType,
  PersonId,
  PortfolioKey,
  PortfolioWeights,
  RebalanceReport,
  SavingsDraw,
  TileOwner,
  TownMarketReport,
  TownState,
  VigorReason,
  VigorReport,
  PillarId,
  PillarStep,
  ModifierTarget,
  NewsItem,
  OwnedShop,
  PendingDecision,
  Plan,
  PlayerState,
  PriceChange,
  Prices,
  RegionId,
  ShiftId,
  ShopId,
  ShopReport,
  TileReport,
  TownOp,
  SkillId,
  Skills,
  TrendId,
  TurnRecord,
  Wave,
  WorldState,
} from './types.ts'

// ---------------------------------------------------------------------------
// Eras: trends (§9.1) and shifts (§9.2) combined into one set of effects
// ---------------------------------------------------------------------------

/** Combined effect of the active eras. Growth adds, multipliers multiply, layoff risk takes the max. */
export interface EraEffects {
  industryGrowth: Record<IndustryId, number>
  salaryMultiplier: Partial<Record<JobId, number>>
  layoffRisk: Partial<Record<JobId, number>>
  livingCostMultiplier: number
  sideMultiplier: number
  pensionMultiplier: number
}

interface ActiveEra {
  key: string
  kind: EraRecord['kind']
  id: TrendId | ShiftId
  effect: EraEffect
}

function activeEras(world: WorldState): ActiveEra[] {
  return [
    ...world.trends.map((t) => ({ key: `trend:${t.trendId}`, kind: 'trend' as const, id: t.trendId, effect: TRENDS[t.trendId] })),
    ...world.shifts.map((s) => ({
      key: `shift:${s.shiftId}`,
      kind: 'shift' as const,
      id: s.shiftId,
      effect: SHIFTS[s.shiftId].stages[s.stage - 1],
    })),
  ]
}

function combineEffects(effects: EraEffect[]): EraEffects {
  const fx: EraEffects = {
    industryGrowth: { tech: 0, energy: 0, construction: 0, consumer: 0 },
    salaryMultiplier: {},
    layoffRisk: {},
    livingCostMultiplier: 1,
    sideMultiplier: 1,
    pensionMultiplier: 1,
  }
  for (const e of effects) {
    for (const [id, g] of Object.entries(e.industryGrowth) as [IndustryId, number][]) fx.industryGrowth[id] += g
    for (const [id, m] of Object.entries(e.salaryMultiplier) as [JobId, number][]) {
      fx.salaryMultiplier[id] = (fx.salaryMultiplier[id] ?? 1) * m
    }
    for (const [id, r] of Object.entries(e.layoffRisk) as [JobId, number][]) {
      fx.layoffRisk[id] = Math.max(fx.layoffRisk[id] ?? 0, r)
    }
    fx.livingCostMultiplier *= e.livingCostMultiplier
    fx.sideMultiplier *= e.sideMultiplier
    fx.pensionMultiplier *= e.pensionMultiplier
  }
  return fx
}

/** Effects of the active eras, optionally leaving one out (`trend:<id>` / `shift:<id>`). */
export function eraEffects(state: GameState, skipKey?: string): EraEffects {
  return combineEffects(activeEras(state.world).filter((e) => e.key !== skipKey).map((e) => e.effect))
}

const NO_ERA: EraEffects = combineEffects([])

/** The eras now in effect, with what each one means for the player (for 「今の時代」「あなたへの影響」). */
export function currentEras(state: GameState) {
  const job = state.player.jobId
  return activeEras(state.world).map((e) => {
    const shift = e.kind === 'shift' ? state.world.shifts.find((s) => s.shiftId === e.id)! : null
    const trend = e.kind === 'trend' ? state.world.trends.find((t) => t.trendId === e.id)! : null
    return {
      kind: e.kind,
      id: e.id,
      name: e.kind === 'trend' ? TRENDS[e.id as TrendId].name : SHIFTS[e.id as ShiftId].name,
      /** Stage number and name for shifts, null for trends. */
      stage: shift ? { index: shift.stage, name: SHIFTS[shift.shiftId].stages[shift.stage - 1].name } : null,
      /** Years left for trends, null for permanent shifts. */
      yearsLeft: trend ? trend.turnsLeft * YEARS_PER_TURN : null,
      forPlayer: {
        salaryMultiplier: e.effect.salaryMultiplier[job] ?? 1,
        layoffRisk: e.effect.layoffRisk[job] ?? 0,
        livingCostMultiplier: e.effect.livingCostMultiplier,
        sideMultiplier: e.effect.sideMultiplier,
        pensionMultiplier: e.effect.pensionMultiplier,
        industryGrowth: e.effect.industryGrowth,
      },
    }
  })
}

/** Industries an event can move, whatever the outcome (safe to show before the result). */
export function omenIndustries(eventId: EventId): IndustryId[] {
  return INDUSTRY_IDS.filter((id) => EVENTS[eventId].outcomes.some((o) => (o.modifiers[id] ?? 0) !== 0))
}

// ---------------------------------------------------------------------------
// Queries (shared with the UI). They return numbers and IDs; wording is the UI's job.
// ---------------------------------------------------------------------------

export function stockValue(state: GameState): number {
  return INDUSTRY_IDS.reduce((sum, id) => sum + state.player.holdings[id] * state.world.prices[id], 0)
}

/** Net worth = cash + stocks + home value + shop's remaining value (rules §15.5). */
export function netWorth(state: GameState): number {
  return state.player.cash + stockValue(state) + townValue(state) + shopsValue(state)
}

/** Net worth split into its four parts; they add up to netWorth (rules §12.1 純資産の内訳). */
export function worthParts(state: GameState): WorthParts {
  return { cash: state.player.cash, stocks: stockValue(state), town: townValue(state), shops: shopsValue(state) }
}

// --- town (rules §16) ---

/**
 * District of a tile now, or null when the id is not a tile of the grid. Without a state, the district at the
 * start of a life (town events can change it, rules §16.6).
 */
export function tileDistrict(tileId: number, state?: GameState): DistrictId | null {
  const layout = state ? state.world.town.layout : TOWN_LAYOUT
  return Number.isInteger(tileId) && tileId >= 0 && tileId < layout.length ? layout[tileId] : null
}

/** Tiles next to one: up, down, left and right within the grid (rules §16.5.3). */
export function neighborTiles(tileId: number): number[] {
  const row = Math.floor(tileId / TOWN_WIDTH)
  const col = tileId % TOWN_WIDTH
  const out: number[] = []
  if (row > 0) out.push(tileId - TOWN_WIDTH)
  if (row < TOWN_HEIGHT - 1) out.push(tileId + TOWN_WIDTH)
  if (col > 0) out.push(tileId - 1)
  if (col < TOWN_WIDTH - 1) out.push(tileId + 1)
  return out
}

/**
 * Applies a town event's outcome to the world's town (mutates `state`) and reports what it did to the player's
 * tiles, priced at this moment (rules §16.6).
 */
function applyTownEffects(
  state: GameState,
  eventId: EventId,
  outcomeIndex: number,
  effects: readonly TownEffect[],
): TownEventReport {
  const town = state.world.town
  const look = (tileId: number) => ({
    district: town.layout[tileId],
    price: tilePrice(state, tileId),
    traffic: tileTraffic(state, tileId).total,
  })
  const before = state.player.tiles.map((t) => ({ tileId: t.tileId, ...look(t.tileId) }))
  const changedTiles = changeTown(town, effects)
  // The storm damages the player's buildings on the shore of the land lived in (rules §21.3.1).
  const damaged: TownEventReport['damaged'] = []
  for (const e of effects) {
    if (e.kind !== 'coastDamage') continue
    for (const t of state.player.tiles) {
      if (!LANDS[state.player.land].coast.includes(t.tileId) || !DISTRICTS[town.layout[t.tileId]].building) continue
      const damageBefore = t.damage
      t.damage = Math.min(DAMAGE_MAX, t.damage + e.amount)
      if (t.damage !== damageBefore) damaged.push({ tileId: t.tileId, damageBefore, damageAfter: t.damage })
    }
  }
  const myTiles = before
    .map((b) => {
      const a = look(b.tileId)
      return {
        tileId: b.tileId,
        districtBefore: b.district,
        districtAfter: a.district,
        priceBefore: b.price,
        priceAfter: a.price,
        trafficBefore: b.traffic,
        trafficAfter: a.traffic,
      }
    })
    .filter((t) => t.districtBefore !== t.districtAfter || t.priceBefore !== t.priceAfter || t.trafficBefore !== t.trafficAfter)
  return { eventId, outcomeIndex, changedTiles, myTiles, damaged }
}

/** Changes a town by a town event's effects (mutates `town`); returns the tiles whose district changed. */
function changeTown(town: TownState, effects: readonly TownEffect[]): number[] {
  const changedTiles: number[] = []
  for (const e of effects) {
    switch (e.kind) {
      case 'newStation': {
        const tileId = town.stationSite ?? town.layout.indexOf('vacant')
        if (tileId >= 0 && town.layout[tileId] === 'vacant') {
          town.layout[tileId] = 'station'
          changedTiles.push(tileId)
        }
        break
      }
      case 'traffic':
        town.traffic[e.district] = (town.traffic[e.district] ?? 0) + e.amount
        break
      case 'nearTraffic':
        town.nearTraffic[e.district] = (town.nearTraffic[e.district] ?? 0) + e.amount
        break
      case 'price':
        town.priceMultiplier[e.district] = (town.priceMultiplier[e.district] ?? 1) * e.multiplier
        break
      case 'vigor':
        town.vigor = clampVigor(town.vigor + e.amount)
        break
      case 'coastDamage':
        // The player's tiles, not the town's: applyTownEffects handles it for the land lived in.
        break
    }
  }
  return changedTiles
}

/** A land's town: the one lived in, or one of the others (rules §21.3.1). */
function townOf(world: WorldState, player: PlayerState, land: LandId): TownState {
  return land === player.land ? world.town : world.otherTowns[land]!
}

/** What a town event's outcome does to a land's town: the land's own effects, else the event's (rules §21.3). */
function landTownEffects(land: LandId, eventId: EventId, outcomeIndex: number): readonly TownEffect[] | undefined {
  return LANDS[land].townEffects[eventId]?.[outcomeIndex] ?? EVENTS[eventId].outcomes[outcomeIndex].town
}

/** The first shopping-street tile not owned, which shop_offer hands over (rules §16.5.1), or null. */
function shopOfferTile(state: GameState): number | null {
  const id = state.world.town.layout.findIndex((d, i) => d === 'shops' && tileOwner(state, i) === 'town')
  return id < 0 ? null : id
}

/** The first residential tile not owned, which home_deal hands over (rules §16.3), or null. */
function homeDealTile(state: GameState): number | null {
  const id = state.world.town.layout.findIndex((d, i) => d === 'homes' && tileOwner(state, i) === 'town')
  return id < 0 ? null : id
}

/** shop_offer's cost: 500 + 50% of that tile's price, 0 when no tile is left (rules §16.5.1). */
export function shopOfferCost(state: GameState): number {
  const id = shopOfferTile(state)
  return id === null ? 0 : SHOP_OFFER_BASE + floorAmount(tilePrice(state, id) * SHOP_OFFER_TILE_SHARE)
}

/** A district's base price and foot traffic in the player's land (rules §21.2). */
function landDistrict(state: GameState, district: DistrictId) {
  return LANDS[state.player.land].districts[district]
}

/** A tile's foot traffic now: district + town events + neighbours, ×0.7 in a pandemic for some, 0–100 (rules §16.5.3). */
export function tileTraffic(state: GameState, tileId: number): TrafficBreakdown {
  const town = state.world.town
  const district = town.layout[tileId]
  const near = new Set(neighborTiles(tileId).map((id) => town.layout[id]))
  let event = town.traffic[district] ?? 0
  for (const d of near) event += town.nearTraffic[d] ?? 0
  const sums = new Map<DistrictId, number>()
  for (const id of neighborTiles(tileId)) {
    const d = town.layout[id]
    const amount = NEIGHBOR_TRAFFIC[d]
    if (amount) sums.set(d, (sums.get(d) ?? 0) + amount)
  }
  if (sums.has('station')) sums.set('station', Math.min(NEIGHBOR_STATION_MAX, sums.get('station')!))
  const neighbors = [...sums].map(([d, amount]) => ({ district: d, amount }))
  const base = landDistrict(state, district).footfall
  const pandemic = PANDEMIC_DISTRICTS.includes(district) && state.world.trends.some((t) => t.trendId === 'pandemic_wave')
  const raw = base + event + neighbors.reduce((sum, n) => sum + n.amount, 0)
  const total = clamp(Math.floor(raw * (pandemic ? PANDEMIC_TRAFFIC : 1) + 1e-9), TRAFFIC_MIN, TRAFFIC_MAX)
  return { district, base, event, neighbors, pandemic, total }
}

/**
 * Price of a district's tile now: base × construction price / 100 × nation living-cost multiplier × region
 * (rules §16.2). Set by the world alone. `region` prices the same town in another region.
 */
export function districtPrice(state: GameState, district: DistrictId, region: RegionId = state.player.region): number {
  return floorAmount(
    (landDistrict(state, district).basePrice *
      (state.world.town.priceMultiplier[district] ?? 1) *
      state.world.prices.construction *
      NATIONS[state.world.nationId].livingCostMultiplier *
      REGIONS[region].homePriceMultiplier) /
      100,
  )
}

/**
 * Price of a tile now: the district's price × (traffic + 60) / (district traffic + 60) × the vigor multiplier
 * (rules §16.2, §16.5.3, §20.2.1).
 */
export function tilePrice(state: GameState, tileId: number): number {
  const d = tileDistrict(tileId, state)
  if (!d) return 0
  const traffic = tileTraffic(state, tileId).total
  return floorAmount(
    (districtPrice(state, d) * (traffic + TRAFFIC_PRICE_OFFSET) * vigorMultiplier(state)) /
      (landDistrict(state, d).footfall + TRAFFIC_PRICE_OFFSET),
  )
}

/** The town's vigor on tile prices and shop customers: (85 + vigor / 2) / 100 (rules §20.2.1). */
export function vigorMultiplier(state: GameState): number {
  return (VIGOR_MULTIPLIER_BASE + VIGOR_MULTIPLIER_SLOPE * state.world.town.vigor) / 100
}

const clampVigor = (v: number) => Math.min(VIGOR_MAX, Math.max(VIGOR_MIN, Math.floor(v)))

/** Who holds a tile (rules §20.2.3). */
export function tileOwner(state: GameState, tileId: number): TileOwner {
  if (state.player.tiles.some((t) => t.tileId === tileId)) return 'me'
  return state.world.town.rivalTiles.includes(tileId) ? 'rival' : 'town'
}

/**
 * What buying a tile costs now (rules §20.2.3): its price when listed, ×1.5 asking a town owner, ×2 from the rival.
 * Null for one's own tile or a tile outside the grid.
 */
export function buyPrice(state: GameState, tileId: number): number | null {
  if (tileDistrict(tileId, state) === null) return null
  const price = tilePrice(state, tileId)
  switch (tileOwner(state, tileId)) {
    case 'me':
      return null
    case 'rival':
      return floorAmount(price * RIVAL_PRICE_MULTIPLIER)
    case 'town':
      return state.world.town.listed.includes(tileId) ? price : floorAmount(price * ASK_OWNER_MULTIPLIER)
  }
}

/** The town figure (rules §20.2.4): 8 tiles or more and vigor 70 or more. */
export function isTownFigure(state: GameState): boolean {
  return state.player.tiles.length >= TOWN_FIGURE_TILES && state.world.town.vigor >= TOWN_FIGURE_VIGOR
}

/**
 * The town's market after the price update (rules §20.2.3): a refused offer brings the rival's shop, then the rival
 * buys first (the new station's site at the first update after its omen, else a tile the player left in the last
 * listing), then three town tiles go on sale, then maybe a new offer. Always MARKET_DRAWS world draws, whatever is
 * used, so the world stream never depends on the player. Mutates `state`.
 */
function townMarket(state: GameState, rng: Rng, age: number = state.age): TownMarketReport {
  const town = state.world.town
  const p = state.player
  const [prebuyRoll, ...rest] = Array.from({ length: MARKET_DRAWS }, () => rng.next())
  const listRolls = rest.slice(0, LISTED_PER_TURN)
  const offerRoll = rest[LISTED_PER_TURN]
  const report: TownMarketReport = { rivalBought: [], rivalShop: null, offer: null, listed: [] }
  const townTiles = () => town.layout.map((_, i) => i).filter((i) => tileOwner(state, i) === 'town')
  const rivalRoom = () => town.rivalTiles.length < RIVAL_MAX_TILES
  const rivalBuys = (tileId: number) => {
    town.rivalTiles = [...town.rivalTiles, tileId].sort((a, b) => a - b)
    town.listed = town.listed.filter((id) => id !== tileId)
  }

  // A refused offer: the rival opens its shop next to the player's tile, on the busiest town tile there.
  const refused = town.offer
  town.offer = null
  if (refused && tileOwner(state, refused.tileId) === 'me' && rivalRoom()) {
    const next = neighborTiles(refused.tileId)
      .filter((id) => tileOwner(state, id) === 'town')
      .sort((a, b) => tileTraffic(state, b).total - tileTraffic(state, a).total || a - b)[0]
    if (next !== undefined) {
      rivalBuys(next)
      town.rivalShops = [...town.rivalShops, next].sort((a, b) => a - b)
      report.rivalShop = { tileId: next, nearTileId: refused.tileId }
      state.lifeLog.push({ kind: 'world', age, text: rivalShopOpenedLine(town.layout[refused.tileId], p.land) })
    }
  }

  // The rival buys first: the station site at the first update after the omen, else a tile left in the listing.
  const siteEvent = LANDS[state.player.land].siteEvent
  const omen = state.world.activeEvents.find((a) => a.eventId === siteEvent)
  const site = town.stationSite
  const siteDue = omen !== undefined && omen.leadRemaining === EVENTS[omen.eventId].lead - 1 && site !== null
  const left = town.listed.filter((id) => tileOwner(state, id) === 'town')
  let bought: number | null = null
  let isSite = false
  if (siteDue && tileOwner(state, site) === 'town') {
    // The life's first new-station omen gives the player more of a chance (rules §20.2.3).
    const first = state.world.omenHistory.filter((h) => h.eventId === siteEvent).length <= 1
    const chance = first ? RIVAL_SITE_FIRST_CHANCE : RIVAL_SITE_CHANCE
    if (prebuyRoll < chance && rivalRoom()) [bought, isSite] = [site, true]
  } else if (left.length > 0 && prebuyRoll < RIVAL_PREBUY_CHANCE && rivalRoom()) {
    bought = left[Math.floor((prebuyRoll / RIVAL_PREBUY_CHANCE) * left.length)]
  }
  if (bought !== null) {
    rivalBuys(bought)
    report.rivalBought.push({ tileId: bought, stationSite: isSite })
    // The site names the land's site; other tiles are named in the land lived in (rules §21.2).
    const site = isSite && siteEvent ? (siteEvent as SiteEventId) : p.land
    state.lifeLog.push({ kind: 'world', age, text: rivalBoughtLine(town.layout[bought], isSite, site) })
  }

  // Three of the town's people's tiles go on sale until the next update.
  town.listed = []
  for (const roll of listRolls) {
    const pool = townTiles().filter((id) => !town.listed.includes(id))
    if (pool.length === 0) break
    town.listed.push(pool[Math.floor(roll * pool.length)])
  }
  report.listed = [...town.listed]

  // The rival's offer for the player's dearest tile that is not the home.
  const offerable = p.tiles.filter((t) => t.use !== 'live')
  if (offerRoll < OFFER_CHANCE && offerable.length > 0 && rivalRoom()) {
    const target = offerable
      .map((t) => ({ tileId: t.tileId, price: tilePrice(state, t.tileId) }))
      .sort((a, b) => b.price - a.price || a.tileId - b.tileId)[0]
    town.offer = { tileId: target.tileId, price: floorAmount(target.price * OFFER_MULTIPLIER) }
    report.offer = { ...town.offer }
  }
  return report
}

/** The vigor steps of a time advance's step 10 (rules §20.2.1), from the town as it stands after the wear. */
function vigorSteps(state: GameState): { reason: VigorReason; amount: number }[] {
  const p = state.player
  const buildings = p.tiles.filter((t) => DISTRICTS[state.world.town.layout[t.tileId]].building)
  const keptCount = buildings.filter((t) => t.damage < VIGOR_KEPT_DAMAGE_BELOW).length
  const kept = Math.floor(keptCount / VIGOR_KEPT_BUILDINGS_PER_POINT)
  const neglected = buildings.length - keptCount
  const rival = Math.floor(state.world.town.rivalTiles.length / VIGOR_RIVAL_TILES_PER_POINT)
  const shops = p.shops.length
  const steps: { reason: VigorReason; amount: number }[] = []
  if (kept > 0) steps.push({ reason: 'keptBuildings', amount: kept })
  if (neglected > 0) steps.push({ reason: 'neglected', amount: -neglected * VIGOR_PER_NEGLECTED_BUILDING })
  if (rival > 0) steps.push({ reason: 'rival', amount: rival })
  if (shops > 0) steps.push({ reason: 'ownShops', amount: shops * VIGOR_PER_SHOP })
  if (p.partner?.status === 'living' && p.partner.type === 'local') {
    steps.push({ reason: 'partnerLocal', amount: VIGOR_PARTNER_LOCAL })
  }
  if (state.world.trends.some((t) => t.trendId === 'pandemic_wave')) {
    steps.push({ reason: 'epidemic', amount: -VIGOR_EPIDEMIC })
  }
  return steps
}

/** Value of a tile at a damage: floor(price × (1 − damage / 200)) (rules §16.2). */
export function damagedValue(price: number, damage: number): number {
  return Math.floor((price * (VALUE_DAMAGE_DIVISOR - damage)) / VALUE_DAMAGE_DIVISOR)
}

/** Value of an owned tile at today's price. */
export function tileValue(state: GameState, tile: OwnedTile): number {
  return damagedValue(tilePrice(state, tile.tileId), tile.damage)
}

/** Cash received when selling a tile: value minus the 5% fee (rules §16.3). */
export function tileSellValue(state: GameState, tile: OwnedTile): number {
  return floorAmount(tileValue(state, tile) * (1 - TILE_SELL_FEE))
}

/** Rent for one time advance if the tile is rented out: price × 9% × (1 − damage / 200) (rules §16.4). */
export function tileRent(state: GameState, tile: OwnedTile): number {
  return floorAmount((tilePrice(state, tile.tileId) * RENT_PER_TURN * (VALUE_DAMAGE_DIVISOR - tile.damage)) / VALUE_DAMAGE_DIVISOR)
}

/** Cost of repairing a tile to damage 0: price × damage / 500 (rules §16.4). */
export function repairCost(state: GameState, tile: OwnedTile): number {
  return Math.floor((tilePrice(state, tile.tileId) * tile.damage) / REPAIR_DIVISOR)
}

/** Sum of the owned tiles' values (counts in net worth, rules §16.4.2). */
export function townValue(state: GameState): number {
  return state.player.tiles.reduce((sum, t) => sum + tileValue(state, t), 0)
}

/** The tile the player lives in, or null when renting a home. */
export function livingTile(player: PlayerState): OwnedTile | null {
  return player.tiles.find((t) => t.use === 'live') ?? null
}



/** Cash returned when closing a shop of a kind: opening cost × refund rate (rules §15.2). */
export function shopRefund(shopId: ShopId): number {
  return floorAmount(SHOPS[shopId].openingCost * SHOPS[shopId].closeRefundRate)
}

/** What all the shops would bring back if closed today (counts in net worth). */
export function shopsValue(state: GameState): number {
  return state.player.shops.reduce((sum, s) => sum + shopRefund(s.shopId), 0)
}

/** The shop the player stands in (rules §20.3): the first of `shops`, or null without a shop. */
export function standingShop(player: PlayerState): OwnedShop | null {
  return player.shops[0] ?? null
}

/** Average purchase price per share, or null with no holdings (rules §15.4). */
export function averageCost(state: GameState, industryId: IndustryId): number | null {
  const held = state.player.holdings[industryId]
  return held > 0 ? state.player.costBasis[industryId] / held : null
}

/** Valuation minus cost basis for an industry (rules §15.4). */
export function unrealizedPnl(state: GameState, industryId: IndustryId): number {
  return state.player.holdings[industryId] * state.world.prices[industryId] - state.player.costBasis[industryId]
}

/** The startup stake as the player may see it: never includes the hidden roll (rules §15.10). */
export function investmentView(state: GameState): { amount: number; investedAge: number; yearsLeft: number } | null {
  const inv = state.player.investment
  return inv ? { amount: inv.amount, investedAge: inv.investedAge, yearsLeft: inv.turnsLeft * YEARS_PER_TURN } : null
}

/** Product of the active temporary modifiers for a target (rules §15.7.2). */
export function modifierMultiplier(player: PlayerState, target: ModifierTarget): number {
  return player.modifiers.filter((m) => m.target === target).reduce((acc, m) => acc * m.multiplier, 1)
}

/** Customer flow of a shop and its reasons: eras × recession × (1 + link × event modifier) (rules §15.3). */
function shopFlow(state: GameState, shop: OwnedShop, eventMods: Partial<Record<IndustryId, number>>) {
  const def = SHOPS[shop.shopId]
  const factors: ShopReport['flowFactors'] = []
  for (const era of activeEras(state.world)) {
    const m = def.eraMultiplier[era.id]
    if (m !== undefined && m !== 1) factors.push({ source: era.kind, id: era.id, multiplier: m })
  }
  if (state.world.economy === 'recession' && def.recessionMultiplier !== 1) {
    factors.push({ source: 'economy', id: 'recession', multiplier: def.recessionMultiplier })
  }
  const mod = eventMods[def.industry] ?? 0
  if (mod !== 0) factors.push({ source: 'event', id: def.industry, multiplier: 1 + def.industryLink * mod })
  const region = REGIONS[state.player.region].shopFlowMultiplier
  if (region !== 1) factors.push({ source: 'region', id: state.player.region, multiplier: region })
  const tileId = shop.tileId
  if (def.trafficWeight !== 0) {
    const t = tileTraffic(state, tileId)
    const multiplier = 1 + def.trafficWeight * (t.total / SHOP_TRAFFIC_BASE - 1)
    if (multiplier !== 1) factors.push({ source: 'traffic', id: t.district, multiplier })
  }
  // Customers take part of the vigor's effect (rules §20.2.1); tile prices take all of it.
  const vigor = 1 + (vigorMultiplier(state) - 1) * VIGOR_SHOP_SHARE
  if (vigor !== 1) factors.push({ source: 'vigor', id: 'vigor', multiplier: vigor })
  // The rival's shop next door takes some customers, for as long as it stands (rules §20.2.3).
  if (neighborTiles(tileId).some((id) => state.world.town.rivalShops.includes(id))) {
    factors.push({ source: 'rival', id: 'rival', multiplier: RIVAL_SHOP_FLOW })
  }
  // News from another land brought people and goods for the time advance after it (rules §21.4).
  if (state.player.landNewsAge === state.age) factors.push({ source: 'land', id: 'land', multiplier: OTHER_LAND_NEWS_FLOW })
  return { flow: factors.reduce((acc, f) => acc * f.multiplier, 1), factors }
}

/** The shop's hours: the player's own (in the shop they stand in) plus the hired people's (rules §20.3). */
export function shopHours(shop: OwnedShop, ownHours: number): number {
  return ownHours + STAFF_HOURS * (shop.staff + shop.family)
}

/** Places left for a helper in a shop: hired people and grown children share STAFF_PER_SHOP_MAX (rules §20.3, §20.4.3). */
function shopRoom(shop: OwnedShop): number {
  return STAFF_PER_SHOP_MAX - shop.staff - shop.family
}

/**
 * Annual shop result for the player's own hours in it, its reputation and flow (rules §15.3, §20.3). The ability is
 * the hours-weighted mean of the player's and the hired people's, written out so nothing is floored before the end.
 * Profit may be negative.
 */
function shopYear(state: GameState, shop: OwnedShop, ownHours: number, flow: number) {
  const def = SHOPS[shop.shopId]
  const skillHours =
    ownHours * state.player.skills[def.skill] +
    STAFF_HOURS * (shop.staff * STAFF_SKILL + shop.family * CHILD_SHOP_SKILL)
  const sales = floorAmount(
    (shopHours(shop, ownHours) * def.salesPerHour + def.salesPerSkill * skillHours) * shop.reputation * flow,
  )
  const fixedCost = shopCost(state, shop)
  return { sales, fixedCost, profit: sales - fixedCost }
}

/** A running shop's annual fixed cost: the kind's on the player's own tile plus the hired people's pay (rules §20.3). */
export function shopCost(state: GameState, shop: OwnedShop): number {
  return shopFixedCost(state, shop.shopId) + STAFF_PAY_PER_YEAR * shop.staff
}

/** The player's own shop hours in a shop: the plan's in the one they stand in, none in the others. */
function ownShopHours(player: PlayerState, plan: Plan, shop: OwnedShop): number {
  return player.shops[0] === shop ? plan.shop : 0
}

/**
 * Annual fixed cost of a shop in the player's region. Every shop stands on the player's own tile, so it pays no
 * rent (rules §16.5.2). Also for the list of shops before opening one.
 */
export function shopFixedCost(state: GameState, shopId: ShopId): number {
  return floorAmount(
    SHOPS[shopId].fixedCostPerYear * REGIONS[state.player.region].shopFixedCostMultiplier * OWN_TILE_SHOP_FIXED_COST,
  )
}

/**
 * Projected annual shop results for a plan under today's world (no event modifier), for the plan and town screens:
 * each shop's and their summed profit. Null without a shop.
 */
export function shopProjection(state: GameState, plan: Plan = state.player.plan) {
  const p = state.player
  if (p.shops.length === 0) return null
  const shops = p.shops.map((shop) => {
    const ownHours = ownShopHours(p, plan, shop)
    const { flow, factors } = shopFlow(state, shop, {})
    return { shop, ownHours, hours: shopHours(shop, ownHours), ...shopYear(state, shop, ownHours, flow), flow, flowFactors: factors }
  })
  return { profit: shops.reduce((sum, s) => sum + s.profit, 0), shops }
}

export function isRetired(age: number): boolean {
  return age >= RETIREMENT_AGE
}

export function isCompanyJob(jobId: JobId): jobId is CompanyJobId {
  return (JOB_IDS as readonly string[]).includes(jobId)
}

export function meetsJobRequirement(jobId: JobId, skills: Skills): boolean {
  return JOBS[jobId].requirements.every((r) => skills[r.skill] >= r.minLevel)
}

/**
 * Floor for money amounts. Multiplying decimal rates in floating point can land just below the
 * exact value (200 × 1.15 = 229.999…), so a tiny epsilon keeps the result equal to the rules' formula.
 */
function floorAmount(x: number): number {
  return Math.floor(x + 1e-9)
}

/** Unrounded full-time annual salary: base × nation × era × rank (rules §5.3). */
function rawSalary(state: GameState, jobId: JobId, rank: number, skills: Skills, fx: EraEffects): number {
  const nation = NATIONS[state.world.nationId].salaryMultiplier[jobId] ?? 1
  const region = REGIONS[state.player.region].salaryMultiplier
  return JOBS[jobId].annualSalary(skills) * nation * region * (fx.salaryMultiplier[jobId] ?? 1) * RANKS[rank].salaryMultiplier
}

/** Full-time (8 hours) annual salary for a job at a given rank (rules §5.3). */
export function salaryAt(
  state: GameState,
  jobId: JobId,
  rank: number,
  skills: Skills = state.player.skills,
  fx: EraEffects = eraEffects(state),
): number {
  return floorAmount(rawSalary(state, jobId, rank, skills, fx))
}

/** Rank the player would hold in a job: current rank in the current job, one lower elsewhere (rules §5.2). */
export function rankFor(state: GameState, jobId: JobId): number {
  return jobId === state.player.jobId ? state.player.rank : Math.max(0, state.player.rank - 1)
}

/** Full-time annual salary for a job, at the rank the player would hold in it. */
export function annualSalary(state: GameState, jobId: JobId, skills: Skills = state.player.skills): number {
  return salaryAt(state, jobId, rankFor(state, jobId), skills)
}

/** Annual amounts for a plan under the given era effects (rules §5.3, §6). */
function yearlyFlows(state: GameState, plan: Plan, fx: EraEffects) {
  const p = state.player
  const retired = isRetired(state.age)
  const independent = p.jobId === 'independent' && !retired
  // Poor health slows the work down (rules §17.3).
  const workMod = modifierMultiplier(p, 'work') * (p.pillars.health < HEALTH_WEAK ? WEAK_WORK_MULTIPLIER : 1)
  const sideMod = modifierMultiplier(p, 'side')
  const salary = retired
    ? 0
    : floorAmount((rawSalary(state, p.jobId, p.rank, p.skills, fx) * plan.work * workMod) / FULL_TIME_HOURS)
  // Independent work hours count as side hours but follow the work modifier (rules §10.3, §15.7.2).
  const sideHours = plan.side * sideMod + (independent ? plan.work * workMod : 0)
  const side =
    p.skills.tech < SIDE_MIN_TECH
      ? 0
      : floorAmount(
          sideHours *
            (SIDE_PER_HOUR_BASE + SIDE_PER_HOUR_PER_TECH * p.skills.tech) *
            fx.sideMultiplier *
            (independent ? INDEPENDENT_SIDE_MULTIPLIER : 1) *
            (p.pcTurnsLeft > 0 ? PC_SIDE_MULTIPLIER : 1),
        )
  const pension = retired ? floorAmount(PENSION_PER_YEAR * fx.pensionMultiplier) : 0
  const living = floorAmount(
    LIVING_COST_PER_YEAR *
      NATIONS[state.world.nationId].livingCostMultiplier *
      fx.livingCostMultiplier *
      REGIONS[p.region].livingCostMultiplier *
      (livingTile(p) ? HOME_LIVING_MULTIPLIER : 1) *
      ((p.partner?.status === 'living' ? PARTNER_LIVING_MULTIPLIER : 1) + CHILD_LIVING_SHARE * youngChildren(state)),
  )
  // A transfer may raise the partner's income for a while (rules §20.4.1); the pension does not move.
  const partner =
    p.partner?.status === 'living'
      ? retired
        ? PARTNER_PENSION_PER_YEAR
        : floorAmount(p.partner.income * modifierMultiplier(p, 'partner'))
      : 0
  return { salary, side, pension, living, partner }
}

/** Children under 20 now (rules §20.4.3): each adds to the living cost. */
export function youngChildren(state: GameState): number {
  return state.player.children.filter((c) => state.age - c.bornAge < CHILD_GROWN_AGE).length
}

/** The first grown child who has not chosen a path yet (rules §20.4.3), or null. */
function childAtPath(state: GameState): Child | null {
  return state.player.children.find((c) => c.path === null && state.age - c.bornAge >= CHILD_GROWN_AGE) ?? null
}

/** Annual income for a plan: salary or pension, plus side business (independent work counts as side). */
export function annualIncome(state: GameState, plan: Plan = state.player.plan) {
  const f = yearlyFlows(state, plan, eraEffects(state))
  return { salary: f.salary, pension: f.pension, side: f.side, partner: f.partner }
}

/** Annual side-business income for a plan (rules §5.3). */
export function sideAnnualIncome(state: GameState, plan: Plan = state.player.plan): number {
  return annualIncome(state, plan).side
}

export function annualLivingCost(state: GameState): number {
  return yearlyFlows(state, state.player.plan, eraEffects(state)).living
}

/** Trading fee rate, lowered by finance (rules §7.1). */
export function tradeFeeRate(state: GameState): number {
  return Math.max(0, FEE_BASE - FEE_DISCOUNT_PER_FINANCE * state.player.skills.finance)
}

export function tradeFee(state: GameState, industryId: IndustryId, quantity: number): number {
  return floorAmount(state.world.prices[industryId] * quantity * tradeFeeRate(state))
}

/** @deprecated 0.01 training cost; TRAIN_SKILL is rejected since 0.02. */
export function trainingCost(skills: Skills, skillId: SkillId): number {
  return TRAINING_COST_PER_LEVEL * Math.max(1, skills[skillId])
}

/** Study XP needed for the next level of a skill (rules §4.2). */
export function studyXpNeeded(level: number): number {
  return STUDY_XP_PER_LEVEL * Math.max(1, level)
}

export function networkGain(skills: Skills, hours: number): number {
  return Math.floor(hours * (NETWORK_GAIN_BASE + NETWORK_GAIN_PER_SOCIAL * skills.social))
}

/** Probability that a clue points at the true outcome (rules §10.1). */
export function clueAccuracy(network: number): number {
  return CLUE_ACCURACY_BASE + (CLUE_ACCURACY_NETWORK_BONUS * network) / NETWORK_MAX
}

/** Next rank and what it still needs, or null at the top. */
export function nextRank(state: GameState): { rank: number; careerPoints: number; minSocial: number } | null {
  const r = state.player.rank + 1
  return r < RANKS.length ? { rank: r, careerPoints: RANKS[r].careerPoints, minSocial: RANKS[r].minSocial } : null
}

/** Base + nation growth and volatility of an industry (eras are added separately, see `eraEffects`). */
export function industryParams(nationId: GameState['world']['nationId'], id: IndustryId) {
  const nation = NATIONS[nationId]
  const def = INDUSTRIES[id]
  return {
    baseGrowth: def.baseGrowth + (nation.baseGrowthBonus[id] ?? 0),
    volatility: def.volatility + (nation.volatilityBonus[id] ?? 0),
    dividendYield: def.dividendYield,
  }
}

/**
 * Pending omens as the player sees them. Never exposes the hidden outcome:
 * `clue` is the (possibly wrong) clue the player saw, `marketView` the outcome the published odds favour
 * (finance perk; `outcomeText` null when the odds are split).
 */
export function pendingEvents(state: GameState): {
  eventId: EventId
  omen: string
  yearsLeft: number
  industries: IndustryId[]
  clue: string | null
  clueSource: Clue['source'] | null
  marketView: { outcomeText: string | null } | null
}[] {
  return state.world.activeEvents.map((a) => {
    const def = EVENTS[a.eventId]
    const clue = state.player.clues.find((c) => c.eventId === a.eventId && c.omenAge === a.omenAge)
    let marketView = null
    if (state.player.skills.finance >= MARKET_VIEW_MIN_FINANCE) {
      const top = Math.max(...def.outcomes.map((o) => o.probability))
      const favoured = def.outcomes.filter((o) => o.probability === top)
      marketView = { outcomeText: favoured.length === 1 ? favoured[0].text : null }
    }
    return {
      eventId: a.eventId,
      omen: def.omen,
      yearsLeft: a.leadRemaining * YEARS_PER_TURN,
      industries: omenIndustries(a.eventId),
      clue: clue ? def.outcomes[clue.outcomeIndex].clue : null,
      clueSource: clue ? clue.source : null,
      marketView,
    }
  })
}

export type WaveKind = 'caught' | 'missed' | 'dodged' | 'hit'

export function waveKind(w: Wave): WaveKind {
  return w.modifier > 0 ? (w.held > 0 ? 'caught' : 'missed') : w.held > 0 ? 'hit' : 'dodged'
}

/** Multi-axis summary for the result screen, with a title per axis (rules §12.4). */
export function lifeScores(state: GameState) {
  const waves = state.eventRecords.flatMap((r) => r.waves)
  const count = (k: WaveKind) => waves.filter((w) => waveKind(w) === k).length
  const fire = state.milestones.find((m) => m.id === 'fire')
  const assets = netWorth(state)
  const ratio = waves.length > 0 ? (count('caught') + count('dodged')) / waves.length : null
  return {
    assets: { value: assets, title: LIFE_TITLES.assets.find((t) => assets >= t.min)!.title },
    career: {
      bestRank: state.player.peakRank,
      jobId: state.player.peakRankJobId,
      title: LIFE_TITLES.career[state.player.peakRank],
    },
    prediction: {
      caught: count('caught'),
      missed: count('missed'),
      dodged: count('dodged'),
      hit: count('hit'),
      /** Share of waves caught or dodged, or null if no wave came. */
      ratio,
      title: ratio === null ? LIFE_TITLES.predictionNone : LIFE_TITLES.prediction.find((t) => ratio >= t.min)!.title,
    },
    freedom: {
      fireAge: fire ? fire.age : null,
      title: fire ? LIFE_TITLES.freedom.find((t) => fire.age <= t.maxAge)!.title : LIFE_TITLES.freedomNone,
    },
    /** Health, purpose and bonds: the life average and its title (rules §17.5). Money is `assets`. */
    pillars: Object.fromEntries(
      PILLAR_IDS.map((id) => {
        const average = pillarAverage(state, id)
        return [id, { average, title: pillarTitle(id, average) }]
      }),
    ) as Record<PillarId, { average: number; title: string }>,
  }
}

// ---------------------------------------------------------------------------
// Game creation
// ---------------------------------------------------------------------------

/**
 * Creates a new life. The world stream (nation, economy, events, eras, prices) comes from `seed`;
 * the personal stream (birth, abilities, layoffs, offers) from `personalSeed` (rules §10).
 */
/** Choices made before the life starts: they draw no random number (rules §19.1). */
/** A land's town as a life finds it on arriving (rules §16, §20.2, §21.2). */
function newTown(land: LandId): TownState {
  const layout = LANDS[land].layout
  return {
    layout: [...layout],
    traffic: {},
    nearTraffic: {},
    priceMultiplier: {},
    stationSite: null,
    vigor: VIGOR_START,
    // The rival starts with the first tile of each of its districts (rules §20.2.3).
    rivalTiles: RIVAL_START_DISTRICTS.map((d) => layout.indexOf(d)).sort((a, b) => a - b),
    rivalShops: [],
    listed: [],
    offer: null,
  }
}

export interface GameOptions {
  partnerPreference?: PartnerPreference
  /** The dream chosen at 20 (rules §22.1); one not offered falls back to the first offer. */
  dream?: DreamId
  /** The birth land, for tests and bots; otherwise drawn from `${personalSeed}:land` (rules §21.3.1). */
  land?: LandId
}

export function createGame(seed: string, personalSeed: string = seed, options: GameOptions = {}): GameState {
  const worldRng = new Rng(hashSeed(`${seed}:world`))
  const personalRng = new Rng(hashSeed(`${personalSeed}:personal`))

  const nationId = NATION_IDS[worldRng.int(NATION_IDS.length)]
  const originId = ORIGIN_IDS[personalRng.int(ORIGIN_IDS.length)]
  const origin = ORIGINS[originId]
  // The land has a stream of its own, so neither the world nor the personal stream moves with it (rules §21.5).
  const land = options.land ?? LAND_IDS[new Rng(hashSeed(`${personalSeed}:land`)).int(LAND_IDS.length)]

  const skills = allocateSkills(personalRng)
  skills[origin.skillBonus] = Math.min(SKILL_MAX, skills[origin.skillBonus] + origin.skillBonusAmount)
  // Initial study focus: the highest skill, ties in finance → tech → social order (rules §4.0).
  const strongest = SKILL_IDS.reduce((a, b) => (skills[b] > skills[a] ? b : a))

  const prices = Object.fromEntries(INDUSTRY_IDS.map((id) => [id, INDUSTRIES[id].initialPrice])) as Prices

  const world: WorldState = {
    nationId,
    economy: 'normal',
    prices,
    activeEvents: [],
    trends: [],
    shifts: [],
    omenHistory: [],
    town: newTown(land),
    otherTowns: Object.fromEntries(LAND_IDS.filter((l) => l !== land).map((l) => [l, newTown(l)])),
  }

  const state: GameState = {
    schemaVersion: 2,
    rulesVersion: '0.02',
    seed,
    personalSeed,
    worldRng: 0,
    personalRng: 0,
    age: START_AGE,
    finished: false,
    world,
    player: {
      originId,
      land,
      birthLand: land,
      landNewsAge: null,
      freeLandMoveAge: null,
      cash: origin.initialCash,
      skills,
      studyXp: { finance: 0, tech: 0, social: 0 },
      jobId: 'clerk',
      rank: 0,
      careerPoints: 0,
      network: 0,
      plan: { ...DEFAULT_PLAN, studyFocus: strongest },
      holdings: { tech: 0, energy: 0, construction: 0, consumer: 0 },
      clues: [],
      decision: null,
      retraining: false,
      laidOffAt: null,
      preLayoffIncome: null,
      peakRank: 0,
      peakRankJobId: 'clerk',
      pendingTraining: null,
      changedJobThisTurn: false,
      costBasis: { tech: 0, energy: 0, construction: 0, consumer: 0 },
      dividendsReceived: { tech: 0, energy: 0, construction: 0, consumer: 0 },
      tiles: [],
      portfolio: null,
      pillars: { ...PILLAR_START },
      pillarHistory: [{ ...PILLAR_START }],
      pcTurnsLeft: 0,
      shops: [],
      partner: null,
      children: [],
      grandchildren: 0,
      partnerPreference: options.partnerPreference ?? 'any',
      dream: newDream(personalSeed, originId, options.dream),
      pastPartners: [],
      modifiers: [],
      investment: null,
      lotteryStake: 0,
      turnsSinceBigEvent: 0,
      luck: { lotteryStaked: 0, lotteryWon: 0, invested: 0, investReturned: 0 },
      region: ORIGIN_REGION[originId],
      regionTurns: 0,
      actionsThisTurn: [],
      proposeWait: 0,
      checkupTurnsLeft: 0,
      exercising: false,
      exerciseTurns: 0,
      lifeEvents: [],
      eventRoll: null,
      flags: [],
      sharpEyeTurnsLeft: 0,
      fitTurnsLeft: 0,
      checkupAge: null,
      actionLinks: [],
      health: { exerciseTurns: 0, checkups: 0, illnesses: 0, accidents: 0 },
    },
    news: [],
    lastReport: null,
    history: [],
    lifeLog: [],
    eventRecords: [],
    eras: [],
    milestones: [],
    dreamRival: newDreamRival(seed),
  }

  // The first turn always has one omen to read (rules §10).
  state.news.push(...drawOmen(world, state.player, worldRng, START_AGE, true))
  // The first tiles for sale, so a twenty-year-old can buy at the price (rules §20.2.3).
  townMarket(state, worldRng)

  state.worldRng = worldRng.state
  state.personalRng = personalRng.state
  state.history.push(record(state))
  state.lifeLog.push({
    kind: 'self',
    age: START_AGE,
    text: `${NATIONS[nationId].name}の${origin.name}に生まれ、${REGIONS[ORIGIN_REGION[originId]].name}で事務職として社会に出た`,
  })
  return state
}

/** 6 points over 3 skills, each at least 1 (rules §3.2). */
function allocateSkills(rng: Rng): Skills {
  const skills: Skills = { finance: 1, tech: 1, social: 1 }
  for (let i = 0; i < INITIAL_SKILL_POINTS - SKILL_IDS.length; i++) {
    skills[SKILL_IDS[rng.int(SKILL_IDS.length)]] += 1
  }
  return skills
}

// ---------------------------------------------------------------------------
// Actions
// ---------------------------------------------------------------------------

const fail = (code: ErrorCode, message: string): ActionResult => ({
  ok: false,
  error: { code, message } satisfies ActionError,
})

const isSkill = (id: string): id is SkillId => Object.hasOwn(SKILLS, id)
const isSelectableJob = (id: string): id is CompanyJobId => (JOB_IDS as readonly string[]).includes(id)
const isHours = (h: number) => Number.isInteger(h) && h >= 0
const num = (n: number) => n.toLocaleString('ja-JP')

export function applyAction(state: GameState, action: Action): ActionResult {
  if (state.finished) return fail('GAME_FINISHED', 'この人生はすでに終わっています')

  switch (action.type) {
    case 'BUY_STOCK':
    case 'SELL_STOCK':
      return fail('DEPRECATED', '株は運用方針で整えます')
    case 'SET_PORTFOLIO':
      return setPortfolio(state, action.weights)
    case 'SET_PLAN':
      return setPlan(state, action.plan)
    case 'BUY_ASSET':
      return buyAsset(state, action.assetId)
    case 'SELL_ASSET':
      return sellAsset(state, action.assetId)
    case 'BUY_LOTTERY':
      return buyLottery(state, action.stake)
    case 'LIFE_ACTION':
      return lifeAction(state, action.actionId, action.option)
    case 'TOWN_ACTION':
      return townAction(state, action.tileId, action.op, action.shopId)
    case 'CHANGE_JOB':
      return changeJob(state, action.jobId)
    case 'RESOLVE_DECISION':
      return resolveDecision(state, action.optionId, action.jobId, action.personId)
    case 'TRAIN_SKILL':
      return fail('DEPRECATED', '学習は「時間の配分」で行います')
    case 'ADVANCE_TIME':
      if (state.player.decision) return fail('DECISION_PENDING', '先に人生の選択をしてください')
      return { ok: true, state: advanceTime(state) }
  }
}

// --- portfolio (rules §18) ---

const PORTFOLIO_KEYS: readonly PortfolioKey[] = [...INDUSTRY_IDS, 'cash']

/** The weights if they are a valid portfolio: the five keys only, multiples of 10 from 0 to 100, summing to 100. */
function parseWeights(raw: Record<string, number>): PortfolioWeights | null {
  const keys = Object.keys(raw)
  if (keys.length !== PORTFOLIO_KEYS.length || !PORTFOLIO_KEYS.every((k) => keys.includes(k))) return null
  const valid = PORTFOLIO_KEYS.every((k) => {
    const v = raw[k]
    return Number.isInteger(v) && v >= 0 && v <= 100 && v % PORTFOLIO_STEP === 0
  })
  if (!valid || PORTFOLIO_KEYS.reduce((sum, k) => sum + raw[k], 0) !== 100) return null
  return Object.fromEntries(PORTFOLIO_KEYS.map((k) => [k, raw[k]])) as PortfolioWeights
}

/** Sets the portfolio policy and rebalances at once (rules §18.1). */
function setPortfolio(state: GameState, raw: Record<string, number>): ActionResult {
  if (state.player.decision) return fail('DECISION_PENDING', '先に人生の選択をしてください')
  const weights = parseWeights(raw)
  if (!weights) return fail('INVALID_WEIGHTS', '割合は4業種と現金を10%刻みで、合計100%にしてください')
  const next = structuredClone(state)
  next.player.portfolio = weights
  rebalance(next)
  return { ok: true, state: next }
}

/** Cash the policy keeps on hand: a year of the current living cost (rules §18.1). */
export function cashReserve(state: GameState): number {
  return annualLivingCost(state) * PORTFOLIO_RESERVE_YEARS
}

/**
 * Money the policy works with: stocks + cash − the reserve, at least 0 (rules §18.1). When the cash is below the
 * reserve, the targets shrink and the policy sells to refill it.
 */
export function investable(state: GameState): number {
  return Math.max(0, stockValue(state) + state.player.cash - cashReserve(state))
}

/** Shares per industry the policy aims at now: floor(floor(investable × weight) / price) (rules §18.2). */
export function portfolioTargets(state: GameState, weights: PortfolioWeights): Holdings {
  const money = investable(state)
  return Object.fromEntries(
    INDUSTRY_IDS.map((id) => [id, Math.floor(Math.floor((money * weights[id]) / 100) / state.world.prices[id])]),
  ) as Holdings
}

/**
 * Trades toward the policy: sells first (which also refills the cash reserve), then buys that fit the cash
 * with the fee (none while in debt).
 * The cash never goes below 0 by buying. Mutates `state` (rules §18.2).
 */
function rebalance(state: GameState): RebalanceReport {
  const p = state.player
  const report: RebalanceReport = { trades: [], fee: 0, refill: 0 }
  if (!p.portfolio) return report
  const cashBefore = p.cash
  const reserve = cashReserve(state)
  const targets = portfolioTargets(state, p.portfolio)
  const prices = state.world.prices
  for (const id of INDUSTRY_IDS) {
    const quantity = p.holdings[id] - targets[id]
    if (quantity <= 0) continue
    const fee = tradeFee(state, id, quantity)
    p.costBasis[id] -= Math.floor((p.costBasis[id] * quantity) / p.holdings[id])
    p.holdings[id] -= quantity
    p.cash += prices[id] * quantity - fee
    report.trades.push({ industryId: id, quantity: -quantity, fee })
    report.fee += fee
  }
  for (const id of INDUSTRY_IDS) {
    if (p.cash < 0) break
    let quantity = targets[id] - p.holdings[id]
    while (quantity > 0 && prices[id] * quantity + tradeFee(state, id, quantity) > p.cash) {
      quantity = Math.min(quantity - 1, Math.floor(p.cash / (prices[id] * (1 + tradeFeeRate(state)))))
    }
    if (quantity <= 0) continue
    const fee = tradeFee(state, id, quantity)
    p.cash -= prices[id] * quantity + fee
    p.holdings[id] += quantity
    p.costBasis[id] += prices[id] * quantity
    report.trades.push({ industryId: id, quantity, fee })
    report.fee += fee
  }
  report.refill = Math.max(0, Math.min(p.cash, reserve) - cashBefore)
  return report
}

/**
 * Shares to sell so that the cash covers `amount` (rules §20.1): spread over the held industries by the policy's
 * weights (by value when the policy holds none of them), whole shares, fees as in §7. Empty when the cash already
 * covers it; null when the cash and every share together fall short.
 */
export function savingsDraw(state: GameState, amount: number): SavingsDraw | null {
  const p = state.player
  const prices = state.world.prices
  const sold: Record<IndustryId, number> = { tech: 0, energy: 0, construction: 0, consumer: 0 }
  const raised = () =>
    INDUSTRY_IDS.reduce((sum, id) => sum + prices[id] * sold[id] - tradeFee(state, id, sold[id]), 0)
  const perShare = (id: IndustryId) => prices[id] * (1 - tradeFeeRate(state))
  // Each pass sells at least one share while short, so the loop ends.
  while (p.cash + raised() < amount) {
    const held = INDUSTRY_IDS.filter((id) => p.holdings[id] - sold[id] > 0)
    if (held.length === 0) return null
    const byPolicy = held.map((id) => p.portfolio?.[id] ?? 0)
    const weights = byPolicy.some((w) => w > 0) ? byPolicy : held.map((id) => prices[id] * (p.holdings[id] - sold[id]))
    const total = weights.reduce((a, b) => a + b, 0)
    const short = amount - p.cash - raised()
    held.forEach((id, i) => {
      if (weights[i] <= 0) return
      const want = Math.max(1, Math.ceil((short * weights[i]) / total / perShare(id)))
      sold[id] += Math.min(p.holdings[id] - sold[id], want)
    })
  }
  const sales = INDUSTRY_IDS.filter((id) => sold[id] > 0).map((id) => ({
    industryId: id,
    quantity: sold[id],
    fee: tradeFee(state, id, sold[id]),
  }))
  return {
    sales,
    drawn: sales.reduce((sum, x) => sum + prices[x.industryId] * x.quantity, 0),
    fee: sales.reduce((sum, x) => sum + x.fee, 0),
  }
}

/** Sells the savings as `savingsDraw` plans, then pays `amount` (mutates `state`). False when it cannot pay. */
function payFromSavings(state: GameState, amount: number): boolean {
  const draw = savingsDraw(state, amount)
  if (!draw) return false
  const p = state.player
  for (const x of draw.sales) {
    p.costBasis[x.industryId] -= Math.floor((p.costBasis[x.industryId] * x.quantity) / p.holdings[x.industryId])
    p.holdings[x.industryId] -= x.quantity
    p.cash += state.world.prices[x.industryId] * x.quantity - x.fee
  }
  p.cash -= amount
  return true
}

function setPlan(
  state: GameState,
  plan: { work: number; study: number; network: number; side: number; shop?: number; studyFocus: string },
): ActionResult {
  const shop = plan.shop ?? 0
  const hours = [plan.work, plan.study, plan.network, plan.side, shop]
  if (!hours.every(isHours)) return fail('INVALID_PLAN', '時間は0以上の整数で配分してください')
  const total = hours.reduce((a, b) => a + b, 0)
  if (total !== TIME_PER_TURN) return fail('INVALID_PLAN', `時間の合計を${TIME_PER_TURN}にしてください（今は${total}）`)
  if (!isSkill(plan.studyFocus)) return fail('UNKNOWN_SKILL', '存在しない能力です')
  if (plan.side > 0 && state.player.skills.tech < SIDE_MIN_TECH) {
    return fail('SIDE_LOCKED', `副業には技術${SIDE_MIN_TECH}以上が必要です`)
  }
  if (shop > 0 && state.player.shops.length === 0) return fail('SHOP_LOCKED', '店の時間は、店を持っているときだけ使えます')
  const next = structuredClone(state)
  next.player.plan = {
    work: plan.work,
    study: plan.study,
    network: plan.network,
    side: plan.side,
    shop,
    studyFocus: plan.studyFocus,
  }
  return { ok: true, state: next }
}

const isShop = (id: string): id is ShopId => Object.hasOwn(SHOPS, id)

function buyAsset(state: GameState, assetId: string): ActionResult {
  if (state.player.decision) return fail('DECISION_PENDING', '先に人生の選択をしてください')
  const p = state.player
  let cost: number
  if (assetId === 'pc') {
    if (p.pcTurnsLeft > 0) return fail('ASSET_LIMIT', '仕事用PCはまだ使えます')
    cost = PC_PRICE
  } else if (isShop(assetId)) {
    return fail('DEPRECATED', '店は町の自分のマスに開きます')
  } else {
    return fail('UNKNOWN_ASSET', '存在しない持ちものです')
  }
  if (cost > p.cash) return fail('INSUFFICIENT_CASH', `現金が足りません（あと${num(cost - Math.max(0, p.cash))}万Cr）`)
  const next = structuredClone(state)
  const np = next.player
  np.cash -= cost
  np.pcTurnsLeft = PC_TURNS
  checkLifeMilestones(next)
  return { ok: true, state: next }
}

function sellAsset(state: GameState, assetId: string): ActionResult {
  if (state.player.decision) return fail('DECISION_PENDING', '先に人生の選択をしてください')
  if (assetId === 'pc') return fail('NOT_SELLABLE', '仕事用PCは売れません')
  if (!isShop(assetId)) return fail('UNKNOWN_ASSET', '存在しない持ちものです')
  return fail('DEPRECATED', '店は町のマスで閉めます')
}

const TOWN_OPS: readonly TownOp[] = [
  'buy',
  'sell',
  'live',
  'rent',
  'stop_rent',
  'repair',
  'repair_all',
  'shop',
  'close_shop',
  'accept_offer',
  'stand',
  'hire',
  'let_go',
]
const isTownOp = (op: string): op is TownOp => (TOWN_OPS as readonly string[]).includes(op)

/** Buys, sells, lives in, rents out or repairs a tile of the town (rules §16.3–16.4). */
function townAction(state: GameState, tileId: number, op: string, shopId?: string): ActionResult {
  if (state.player.decision) return fail('DECISION_PENDING', '先に人生の選択をしてください')
  const district = tileDistrict(tileId, state)
  if (!district) return fail('UNKNOWN_TILE', '存在しないマスです')
  if (!isTownOp(op)) return fail('UNKNOWN_OP', 'そのマスでできることではありません')
  const p = state.player
  const age = state.age
  const owned = p.tiles.find((t) => t.tileId === tileId)
  const def = DISTRICTS[district]
  const next = structuredClone(state)
  const np = next.player
  const tile = np.tiles.find((t) => t.tileId === tileId)
  const pay = (cost: number): ActionResult | null => {
    if (cost > np.cash) return fail('INSUFFICIENT_CASH', `現金が足りません（あと${num(cost - Math.max(0, np.cash))}万Cr）`)
    np.cash -= cost
    return null
  }
  // Buying, repairing and opening a shop may sell the savings for what the cash lacks (rules §20.1).
  const payWithSavings = (cost: number): ActionResult | null => {
    if (payFromSavings(next, cost)) return null
    const short = cost - Math.max(0, p.cash) - Math.max(0, stockValue(state))
    return fail('INSUFFICIENT_CASH', `現金と蓄えを合わせても足りません（あと${num(Math.max(1, short))}万Cr）`)
  }
  if (op === 'buy') {
    if (owned) return fail('ALREADY_OWNED', 'このマスはもう持っています')
    const price = buyPrice(state, tileId)!
    const short = payWithSavings(price)
    if (short) return short
    // From the rival, its shop on the tile goes too; a tile for sale is no longer listed (rules §20.2.3).
    const town = next.world.town
    town.rivalTiles = town.rivalTiles.filter((id) => id !== tileId)
    town.rivalShops = town.rivalShops.filter((id) => id !== tileId)
    town.listed = town.listed.filter((id) => id !== tileId)
    np.tiles.push({ tileId, boughtAge: age, price, damage: def.building ? BOUGHT_DAMAGE : 0, use: 'none' })
    next.lifeLog.push({ kind: 'self', age, text: `${def.name}のマスを${num(price)}万Crで買った` })
    checkLifeMilestones(next)
    return { ok: true, state: next }
  }
  if (op === 'accept_offer') {
    const offer = state.world.town.offer
    if (!offer || offer.tileId !== tileId || !owned) return fail('ACTION_UNAVAILABLE', 'このマスへの買収の話はありません')
    // Sold to the rival at the offer, no fee; a shop on it closes (rules §20.2.3).
    if (owned.use === 'shop') closeShop(next, tileId)
    np.cash += offer.price
    np.tiles = np.tiles.filter((t) => t.tileId !== tileId)
    next.world.town.rivalTiles = [...next.world.town.rivalTiles, tileId].sort((a, b) => a - b)
    next.world.town.offer = null
    next.lifeLog.push({ kind: 'self', age, text: rivalOfferAcceptedLine(district, offer.price, next.player.land) })
    checkLifeMilestones(next) // the price can pass a net-worth gate (Codex R-01)
    return { ok: true, state: next }
  }
  if (op === 'repair_all') {
    // Every damaged own tile at once, the costs summed (rules §20.2.2); any tile id of the town will do.
    const damaged = p.tiles.filter((t) => t.damage > 0)
    if (damaged.length === 0) return fail('ACTION_UNAVAILABLE', '傷んだマスはありません')
    const short = payWithSavings(damaged.reduce((sum, t) => sum + repairCost(state, t), 0))
    if (short) return short
    for (const t of np.tiles) t.damage = 0
    checkLifeMilestones(next) // repaired tiles are worth more and can pass a net-worth gate (Codex R-01)
    return { ok: true, state: next }
  }
  if (!owned || !tile) return fail('NOT_OWNED', 'このマスは持っていません')
  switch (op) {
    case 'sell': {
      if (owned.boughtAge === age) return fail('JUST_BOUGHT', '買ったターンには売れません')
      // Selling the shop's tile closes the shop too (rules §16.5.1).
      if (owned.use === 'shop') closeShop(next, tileId)
      const value = tileSellValue(state, owned)
      np.cash += value
      np.tiles = np.tiles.filter((t) => t.tileId !== tileId)
      next.lifeLog.push({ kind: 'self', age, text: `${def.name}のマスを${num(value)}万Crで売った` })
      break
    }
    case 'live': {
      if (!def.building) return fail('NO_BUILDING', '建物のないマスには住めません')
      if (owned.use === 'live') return fail('ACTION_UNAVAILABLE', 'すでにこのマスに住んでいます')
      if (owned.use === 'rent') return fail('ACTION_UNAVAILABLE', '貸しているマスには住めません（先に貸すのをやめてください）')
      if (owned.use === 'shop') return fail('ACTION_UNAVAILABLE', '店のマスには住めません')
      const from = np.tiles.find((t) => t.use === 'live')
      if (from) {
        const short = pay(MOVE_IN_TOWN_COST)
        if (short) return short
        from.use = 'none'
      }
      tile.use = 'live'
      next.lifeLog.push({ kind: 'self', age, text: `${def.name}のマスに住み始めた` })
      break
    }
    case 'rent': {
      if (!def.building) return fail('NO_BUILDING', '建物のないマスは貸せません')
      if (owned.use === 'live') return fail('ACTION_UNAVAILABLE', '住んでいるマスは貸せません')
      if (owned.use === 'rent') return fail('ACTION_UNAVAILABLE', 'すでに貸しています')
      if (owned.use === 'shop') return fail('ACTION_UNAVAILABLE', '店のマスは貸せません')
      tile.use = 'rent'
      next.lifeLog.push({ kind: 'self', age, text: `${def.name}のマスを貸し始めた` })
      break
    }
    case 'stop_rent': {
      if (owned.use !== 'rent') return fail('ACTION_UNAVAILABLE', 'このマスは貸していません')
      tile.use = 'none'
      break
    }
    case 'repair': {
      if (owned.damage === 0) return fail('ACTION_UNAVAILABLE', '傷みはありません')
      const short = payWithSavings(repairCost(state, owned))
      if (short) return short
      tile.damage = 0
      break
    }
    case 'shop': {
      if (!def.building) return fail('NO_BUILDING', '建物のないマスには店を開けません')
      if (owned.use === 'shop') return fail('ACTION_UNAVAILABLE', 'このマスにはもう店があります')
      if (p.shops.length >= SHOP_MAX) return fail('ASSET_LIMIT', `店は${SHOP_MAX}軒までです`)
      if (owned.use === 'live') return fail('ACTION_UNAVAILABLE', '住んでいるマスには店を開けません')
      if (owned.use === 'rent') return fail('ACTION_UNAVAILABLE', '貸しているマスには店を開けません（先に貸すのをやめてください）')
      if (shopId === undefined || !isShop(shopId)) return fail('UNKNOWN_ASSET', '存在しない店です')
      const short = payWithSavings(SHOPS[shopId].openingCost)
      if (short) return short
      tile.use = 'shop'
      // A branch of a shop kind already run opens with part of the best one's reputation (rules §20.3 のれん分け).
      const start = SHOPS[shopId].reputation.start
      const same = p.shops.filter((s) => s.shopId === shopId).map((s) => s.reputation)
      const branch = same.length > 0 ? (Math.max(...same) - start) * BRANCH_REPUTATION_SHARE : 0
      np.shops.push({ shopId, openedAge: age, tileId, reputation: 0, staff: 0, family: 0, seq: nextShopSeq(np.shops) })
      np.shops[np.shops.length - 1].reputation = openingReputation(next, shopId, tileId, start + branch)
      raiseFlag(next, 'shopkeeper', null)
      next.lifeLog.push({ kind: 'self', age, text: `${def.name}のマスに${SHOPS[shopId].name}を開いた` })
      break
    }
    case 'close_shop': {
      if (owned.use !== 'shop') return fail('ACTION_UNAVAILABLE', 'このマスに店はありません')
      closeShop(next, tileId)
      break
    }
    case 'stand': {
      // The shop hours go to this shop from now on (rules §20.3).
      const i = np.shops.findIndex((s) => s.tileId === tileId)
      if (i < 0) return fail('ACTION_UNAVAILABLE', 'このマスに店はありません')
      if (i === 0) return fail('ACTION_UNAVAILABLE', 'すでにこの店に立っています')
      // The others keep the order they were opened in (backlog CX-3).
      const rest = np.shops.map((s, j) => ({ s, key: shopSeq(s, j) })).filter((_, j) => j !== i)
      np.shops = [np.shops[i], ...rest.sort((a, b) => a.key - b.key).map((x) => x.s)]
      break
    }
    case 'hire':
    case 'let_go': {
      const shop = np.shops.find((s) => s.tileId === tileId)
      if (!shop) return fail('ACTION_UNAVAILABLE', 'このマスに店はありません')
      if (op === 'hire' && shopRoom(shop) <= 0) {
        return fail('ACTION_UNAVAILABLE', `雇えるのは1軒に${STAFF_PER_SHOP_MAX}人までです`)
      }
      if (op === 'let_go' && shop.staff === 0) return fail('ACTION_UNAVAILABLE', 'この店に雇っている人はいません')
      shop.staff += op === 'hire' ? 1 : -1
      break
    }
  }
  checkLifeMilestones(next)
  return { ok: true, state: next }
}

/** A shop's opening order; saves from before backlog CX-3 have none, and their place in the list stands in. */
function shopSeq(shop: OwnedShop, index: number): number {
  return shop.seq ?? index
}

/** The opening order for the next shop: one past every shop held (rules §20.3, backlog CX-3). */
function nextShopSeq(shops: readonly OwnedShop[]): number {
  return shops.reduce((m, s, j) => Math.max(m, shopSeq(s, j) + 1), 0)
}

/**
 * Closes the shop on a tile, else the one the player stands in: refund, the hired people go. The shop hours stay
 * for the next shop, or move to work when none is left (rules §15.1, §15.2, §20.3). Mutates `state`.
 */
function closeShop(state: GameState, tileId?: number) {
  const p = state.player
  const shop = tileId === undefined ? p.shops[0] : p.shops.find((s) => s.tileId === tileId)
  if (!shop) return
  const def = SHOPS[shop.shopId]
  p.cash += shopRefund(shop.shopId)
  p.shops = p.shops.filter((s) => s !== shop)
  // A child helping there stays near but no longer works in a shop (rules §20.4.3).
  for (const c of p.children) if (c.shopTileId === shop.tileId) c.shopTileId = null
  if (p.shops.length === 0) p.plan = { ...p.plan, work: p.plan.work + p.plan.shop, shop: 0 }
  const tile = p.tiles.find((t) => t.tileId === shop.tileId)
  if (tile?.use === 'shop') tile.use = 'none'
  state.lifeLog.push({ kind: 'self', age: state.age, text: `${def.name}を閉めた` })
}

function buyLottery(state: GameState, stake: number): ActionResult {
  if (!LOTTERY_STAKES.includes(stake)) {
    return fail('INVALID_STAKE', `掛け金は${LOTTERY_STAKES.join('・')}万Crから選んでください`)
  }
  if (state.player.lotteryStake > 0) return fail('ALREADY_BOUGHT', '宝くじは1ターンに1回までです')
  if (stake > state.player.cash) return fail('INSUFFICIENT_CASH', '現金が足りません')
  const next = structuredClone(state)
  next.player.cash -= stake
  next.player.lotteryStake = stake
  next.player.luck.lotteryStaked += stake
  return { ok: true, state: next }
}

const isLifeAction = (id: string): id is LifeActionId => (LIFE_ACTION_IDS as readonly string[]).includes(id)
const isRegion = (id: string): id is RegionId => Object.hasOwn(REGIONS, id)

/** Success chance of proposing to live together: min(95%, 60% + 5% × social) (rules §15.11). */
export function proposeChance(skills: Skills): number {
  return Math.min(PROPOSE_MAX_CHANCE, PROPOSE_BASE_CHANCE + PROPOSE_CHANCE_PER_SOCIAL * skills.social)
}

/** Cash cost of a move to another land: a move's, or nothing in the turn poor_catch's 「移る」 was chosen (rules §21.3). */
export function landMoveCost(state: GameState): number {
  return state.player.freeLandMoveAge === state.age ? 0 : moveCost(state)
}

/** Cash cost of moving (rules §15.11). */
export function moveCost(state: GameState): number {
  return floorAmount(MOVE_COST * (activeFlags(state.player).has('partnered') ? PARTNERED_MOVE_COST : 1))
}

const isLand = (id: string): id is LandId => (LAND_IDS as readonly string[]).includes(id)

/**
 * A move to another land (rules §21.4): the cost of a move, its tiles sold first; that land's town, as the world
 * left it, becomes the one lived in, with vigor starting again from 30. The region stays.
 */
function moveLand(
  state: GameState,
  next: GameState,
  land: LandId,
  cash: (cost: number) => ActionResult | null,
): ActionResult {
  const p = state.player
  if (land === p.land) return fail('SAME_LAND', 'すでにその土地に住んでいます')
  if (p.tiles.length > 0) return fail('TILE_OWNED', '町にマスを持っていると引っ越せません（先に売ってください）')
  const cost = landMoveCost(state)
  const short = cash(cost)
  if (short) return short
  const np = next.player
  np.cash -= cost
  np.network -= Math.floor(p.network * MOVE_NETWORK_LOSS)
  np.land = land
  np.regionTurns = 0
  const arriving = next.world.otherTowns[land]!
  next.world.otherTowns = { ...next.world.otherTowns, [p.land]: next.world.town }
  delete next.world.otherTowns[land]
  next.world.town = { ...arriving, vigor: VIGOR_START }
  next.lifeLog.push({ kind: 'self', age: state.age, text: `${LAND_TEXT[p.land].name}から${LAND_TEXT[land].name}へ移り住んだ` })
  next.player.actionsThisTurn.push('move')
  return { ok: true, state: next }
}

/** Self-chosen life actions (rules §15.11). */
function lifeAction(state: GameState, actionId: string, option: string | undefined): ActionResult {
  if (!isLifeAction(actionId)) return fail('UNKNOWN_ACTION', '存在しない行動です')
  const p = state.player
  if (p.decision) return fail('DECISION_PENDING', '先に人生の選択をしてください')
  if (p.actionsThisTurn.includes(actionId)) return fail('ALREADY_DONE', 'この行動は1ターンに1回までです')
  const cash = (cost: number) =>
    cost > p.cash ? fail('INSUFFICIENT_CASH', `現金が足りません（あと${num(cost - Math.max(0, p.cash))}万Cr）`) : null
  const next = structuredClone(state)
  const np = next.player
  const age = state.age
  switch (actionId) {
    case 'move': {
      if (option !== undefined && isLand(option)) return moveLand(state, next, option, cash)
      if (option === undefined || !isRegion(option)) return fail('UNKNOWN_REGION', '引っ越し先の地域を選んでください')
      if (option === p.region) return fail('SAME_REGION', 'すでにその地域に住んでいます')
      if (p.tiles.length > 0) return fail('TILE_OWNED', '町にマスを持っていると引っ越せません（先に売ってください）')
      const cost = moveCost(state)
      const short = cash(cost)
      if (short) return short
      np.cash -= cost
      np.network -= Math.floor(p.network * MOVE_NETWORK_LOSS)
      np.region = option
      np.regionTurns = 0
      next.lifeLog.push({ kind: 'self', age, text: `${REGIONS[p.region].name}から${REGIONS[option].name}に引っ越した` })
      break
    }
    case 'seek_partner': {
      // The meeting is drawn at the age reached by the next advance (rules §15.11, §15.7.1 R-3).
      const reached = { ...state, age: age + YEARS_PER_TURN }
      if (p.partner || reached.age >= SEEK_PARTNER_MAX_AGE) {
        return fail('ACTION_UNAVAILABLE', `出会いを探せるのは、パートナーがいない${SEEK_PARTNER_MAX_AGE - YEARS_PER_TURN}歳未満のときです`)
      }
      if (!canRecur(reached, 'meet')) return fail('ACTION_UNAVAILABLE', '今は新しい出会いが見つかりそうにありません')
      const short = cash(SEEK_PARTNER_COST)
      if (short) return short
      np.cash -= SEEK_PARTNER_COST
      break
    }
    case 'propose': {
      const turns = p.partner ? Math.floor((age - p.partner.since) / YEARS_PER_TURN) : 0
      if (p.partner?.status !== 'dating' || turns < PROPOSE_MIN_DATING_TURNS) {
        return fail('ACTION_UNAVAILABLE', '一緒に暮らそうと言えるのは、交際して1ターン以上たってからです')
      }
      if (p.proposeWait > 0) return fail('ACTION_UNAVAILABLE', '前に断られてから、まだ時間がたっていません')
      const short = cash(PROPOSE_COST)
      if (short) return short
      np.cash -= PROPOSE_COST
      break
    }
    case 'checkup': {
      const short = cash(CHECKUP_COST)
      if (short) return short
      np.cash -= CHECKUP_COST
      np.checkupTurnsLeft = CHECKUP_TURNS
      np.checkupAge = age
      np.health.checkups += 1
      break
    }
    case 'wish_child': {
      // Rules §22.5: while living together, at the ages a child can come, below the most children.
      if (p.partner?.status !== 'living' || age < CHILD_AGE_MIN || age > CHILD_AGE_MAX || p.children.length >= CHILDREN_MAX) {
        return fail('ACTION_UNAVAILABLE', `子どもを望めるのは、誰かと一緒に暮らす${CHILD_AGE_MIN}〜${CHILD_AGE_MAX}歳のとき（${CHILDREN_MAX}人まで）です`)
      }
      const short = cash(WISH_CHILD_COST)
      if (short) return short
      np.cash -= WISH_CHILD_COST
      // The first name not already taken, so siblings never share one.
      const taken = new Set(p.children.map((c) => c.nameIndex))
      const nameIndex = CHILDREN.findIndex((_, i) => !taken.has(i))
      np.children.push({ nameIndex, bornAge: age, path: null, shopTileId: null })
      next.lifeLog.push({ kind: 'self', age, text: `${childName(nameIndex)}が生まれた` })
      np.actionsThisTurn.push(actionId)
      checkLifeMilestones(next)
      return { ok: true, state: next }
    }
    case 'exercise': {
      if (option !== 'start' && option !== 'stop') return fail('UNKNOWN_OPTION', '運動は start か stop を選んでください')
      if ((option === 'start') === p.exercising) {
        return fail('ACTION_UNAVAILABLE', p.exercising ? 'すでに運動を続けています' : '運動はしていません')
      }
      np.exercising = option === 'start'
      if (!np.exercising) {
        if (p.exerciseTurns >= FIT_TURNS) np.fitTurnsLeft = FIT_AFTER_TURNS
        np.exerciseTurns = 0
      }
      next.lifeLog.push({ kind: 'self', age, text: np.exercising ? '運動の習慣を始めた' : '運動の習慣をやめた' })
      break
    }
  }
  np.actionsThisTurn.push(actionId)
  checkLifeMilestones(next) // every life action is judged, as rules §22.2 says (Codex R-01)
  return { ok: true, state: next }
}

function requirementMessage(jobId: JobId): string {
  return JOBS[jobId].requirements.map((r) => `${SKILLS[r.skill].name}${r.minLevel}`).join('・')
}

function changeJob(state: GameState, jobId: string): ActionResult {
  if (!isSelectableJob(jobId)) return fail('UNKNOWN_JOB', '存在しない職業です')
  if (state.player.decision) return fail('DECISION_PENDING', '先に人生の選択をしてください')
  if (state.player.retraining) return fail('RETRAINING', '学び直しの間は転職できません')
  if (isRetired(state.age)) return fail('RETIRED', '65歳以上は退職しているため転職できません')
  if (state.player.changedJobThisTurn) return fail('ALREADY_CHANGED_JOB', '転職は1ターンに1回までです')
  if (state.player.jobId === jobId) return fail('SAME_JOB', 'すでにその職業に就いています')
  if (!meetsJobRequirement(jobId, state.player.skills)) {
    return fail('JOB_REQUIREMENT_NOT_MET', `${JOBS[jobId].name}には${requirementMessage(jobId)}以上が必要です`)
  }
  const next = structuredClone(state)
  next.lifeLog.push({ kind: 'self', age: state.age, text: `${JOBS[state.player.jobId].name}から${JOBS[jobId].name}に転職` })
  // Changing jobs drops one rank and resets the career hours (rules §5.2).
  next.player.jobId = jobId
  next.player.rank = Math.max(0, state.player.rank - 1)
  next.player.careerPoints = 0
  next.player.changedJobThisTurn = true
  return { ok: true, state: next }
}

function resolveDecision(
  state: GameState,
  optionId: string,
  jobId: string | undefined,
  personId: string | undefined,
): ActionResult {
  const decision = state.player.decision
  if (!decision) return fail('NO_DECISION', '選ぶべきことはありません')
  const matches = decision.options.filter((o) => o.id === optionId)
  if (matches.length === 0) return fail('UNKNOWN_OPTION', '存在しない選択肢です')
  // Offers can list several jobs and a meeting several people under one option id.
  const option =
    jobId !== undefined
      ? matches.find((o) => o.jobId === jobId)
      : personId !== undefined
        ? matches.find((o) => o.personId === personId)
        : matches.length === 1
          ? matches[0]
          : null
  if (!option) {
    if (matches.some((o) => o.personId)) return fail('UNKNOWN_OPTION', personId === undefined ? '会う人を選んでください' : 'その人は候補にいません')
    return fail('UNKNOWN_OPTION', jobId === undefined ? '移る職を選んでください' : 'その職は選べません')
  }
  if (!option.available) return fail('OPTION_UNAVAILABLE', 'その選択肢は条件を満たしていません')
  if (decision.kind === 'event') return resolveLifeEvent(state, decision, optionId, option.personId ?? null)

  const next = structuredClone(state)
  const p = next.player
  const age = state.age
  const setJob = (id: JobId, rank: number, careerPoints: number) => {
    p.jobId = id
    p.rank = rank
    p.careerPoints = careerPoints
  }
  switch (`${decision.kind}:${optionId}`) {
    case 'layoff:reemploy':
      setJob('clerk', 0, 0)
      next.lifeLog.push({ kind: 'self', age, text: '事務職として再就職した' })
      break
    case 'layoff:retrain':
      // Unemployed until the next time advance ends, then clerk (rules §10.3).
      setJob('unemployed', 0, 0)
      p.retraining = true
      next.lifeLog.push({ kind: 'self', age, text: '仕事を離れて学び直すことにした' })
      break
    case 'layoff:independent':
      setJob('independent', 0, 0)
      next.lifeLog.push({ kind: 'self', age, text: '副業を本業にして独立した' })
      break
    case 'offer:accept':
      // Keeps the rank; career hours set to that rank's threshold (rules §10.3).
      next.lifeLog.push({ kind: 'self', age, text: `誘いを受け、${JOBS[p.jobId].name}から${JOBS[option.jobId!].name}に移った` })
      setJob(option.jobId!, p.rank, RANKS[p.rank].careerPoints)
      break
    case 'offer:decline':
      next.lifeLog.push({ kind: 'self', age, text: '引き抜きの誘いを断った' })
      break
  }
  // Resolving a layoff or accepting an offer is this turn's job change (closes the reemploy-then-switch-back loophole).
  if (optionId !== 'decline') p.changedJobThisTurn = true
  p.decision = null
  return { ok: true, state: next }
}

/** Plain facts about the player for life event conditions and amounts (rules §15.7). */
export function eventContext(state: GameState): EventContext {
  const p = state.player
  return {
    age: state.age,
    land: p.land,
    isCompany: isCompanyJob(p.jobId),
    plan: p.plan,
    network: p.network,
    cash: p.cash,
    skills: p.skills,
    hasHome: livingTile(p) !== null,
    tiles: p.tiles.length,
    hasShop: p.shops.length > 0,
    shops: p.shops.length,
    children: p.children.length,
    grownChildren: p.children.filter((c) => state.age - c.bornAge >= CHILD_GROWN_AGE).length,
    shopRoom: p.shops.some((x) => shopRoom(x) > 0),
    partner: p.partner,
    partnerTurns: p.partner ? Math.floor((state.age - p.partner.since) / YEARS_PER_TURN) : 0,
    meetCandidates: PARTNER_TYPE_IDS.filter((t) => meetPool(p, t).length > 0).length,
    investing: p.investment !== null,
    homePrice: districtPrice(state, 'homes'),
    homeLeft: homeDealTile(state) !== null,
    shopOfferCost: shopOfferCost(state),
    annualSalary: isCompanyJob(p.jobId) && !isRetired(state.age) ? salaryAt(state, p.jobId, p.rank) : 0,
    sideAnnual: sideAnnualIncome(state),
    pillars: p.pillars,
  }
}

/** Effects that spend cash by choice; they are refused when the cash is no longer there. */
function choiceCost(effect: EventEffect, x: number): number {
  switch (effect.kind) {
    case 'buyHomeX':
    case 'invest':
    case 'takeOverShop':
      return x
    default:
      return 0
  }
}

function resolveLifeEvent(
  state: GameState,
  decision: PendingDecision,
  optionId: string,
  personId: PersonId | null,
): ActionResult {
  const eventId = decision.eventId!
  const def = LIFE_EVENTS[eventId]
  const effects = def.options.find((o) => o.id === optionId)!.effects
  const x = decision.amount ?? 0
  const cost = effects.reduce((sum, e) => sum + choiceCost(e, x), 0)
  if (cost > 0 && cost > state.player.cash) {
    return fail('INSUFFICIENT_CASH', `現金が足りません（あと${num(cost - Math.max(0, state.player.cash))}万Cr）`)
  }

  const next = structuredClone(state)
  const p = next.player
  const age = state.age
  const text = LIFE_EVENT_TEXT[eventId]
  const label = text.options[optionId]?.label ?? optionId
  // A meeting names the person chosen (rules §19.3).
  next.lifeLog.push({ kind: 'self', age, text: `${text.title}：${label}${personId ? `（${PEOPLE[personId].name}）` : ''}` })
  const entry = p.lifeEvents.findLast((e) => e.eventId === eventId && e.optionId === null)
  if (entry) entry.optionId = optionId
  const flag = OPTION_FLAGS[`${eventId}:${optionId}`]
  if (flag) raiseFlag(next, flag, eventId)
  if (flag === 'sharp_eye') p.sharpEyeTurnsLeft = SHARP_EYE_TURNS
  const costs = decision.costMultiplier ?? 1
  const focus = decision.studyFocus ?? p.plan.studyFocus
  for (const e of effects) {
    const scaled = e.kind === 'cash' && e.amount < 0 ? { ...e, amount: floorAmount(e.amount * costs) } : e
    const outcome = applyEventEffect(next, scaled, x, p.eventRoll ?? 0, focus, personId)
    if (outcome) {
      if (entry) entry.outcome = outcome
      const line = text.outcomes?.[outcome](x)
      if (line) next.lifeLog.push({ kind: 'self', age, text: line })
    }
  }
  p.decision = null
  p.eventRoll = null
  // burnout: thinking of a change brings one offer (rules §17.3).
  if (effects.some((e) => e.kind === 'offerJob')) p.decision = otherJobOffer(next)
  checkLifeMilestones(next)
  return { ok: true, state: next }
}

/**
 * Applies one life event effect to `state` (mutates it). `x` is the event's amount X.
 * Returns the outcome of a gamble, null for every other effect.
 */
function applyEventEffect(
  state: GameState,
  e: EventEffect,
  x: number,
  hiddenRoll: number,
  focus: SkillId,
  personId: PersonId | null,
): 'win' | 'lose' | null {
  const p = state.player
  const age = state.age
  switch (e.kind) {
    case 'cash':
      p.cash += e.amount
      break
    case 'cashX':
      p.cash += floorAmount(e.factor * x)
      break
    case 'xp':
      gainStudyXp(state, e.amount, focus)
      break
    case 'network':
      p.network = clamp(p.network + e.amount, 0, NETWORK_MAX)
      break
    case 'reputation':
      // The shop the player stands in (rules §20.3).
      if (p.shops[0]) p.shops[0].reputation = clampReputation(state, p.shops[0], p.shops[0].reputation + e.amount)
      break
    case 'careerPoints':
      p.careerPoints = Math.max(0, p.careerPoints + e.amount)
      break
    case 'modifier':
      p.modifiers.push({ target: e.target, multiplier: e.multiplier, turnsLeft: e.turns })
      break
    case 'skillUp': {
      p.skills[focus] = Math.min(SKILL_MAX, p.skills[focus] + e.amount)
      if (p.skills[focus] >= SKILL_MAX) p.studyXp[focus] = 0
      break
    }
    case 'partner':
      if (e.status === 'none') {
        p.partner = null
      } else if (e.status === 'dating') {
        // Dating starts with the person chosen in the meeting (rules §19.2).
        if (!personId) break
        p.partner = { status: 'dating', since: age, income: 0, personId, type: PEOPLE[personId].type, married: false }
        p.pastPartners.push(personId)
      } else if (p.partner) {
        p.partner = { ...p.partner, status: 'living', since: age, income: x }
        raiseFlag(state, 'partnered', null)
      }
      break
    case 'buyHomeX': {
      // An acquaintance's residential tile: the first one not owned yet (rules §16.3). None left: nothing happens.
      const tileId = homeDealTile(state)
      if (tileId === null) break
      state.world.town.listed = state.world.town.listed.filter((id) => id !== tileId)
      p.cash -= x
      for (const t of p.tiles) if (t.use === 'live') t.use = 'none'
      p.tiles.push({ tileId, boughtAge: age, price: x, damage: BOUGHT_DAMAGE, use: 'live' })
      break
    }
    case 'takeOverShop': {
      // The shopping-street tile and its shop (rules §16.5.1).
      const tileId = shopOfferTile(state)
      if (tileId === null) break
      state.world.town.listed = state.world.town.listed.filter((id) => id !== tileId)
      p.cash -= x
      p.tiles.push({ tileId, boughtAge: age, price: tilePrice(state, tileId), damage: BOUGHT_DAMAGE, use: 'shop' })
      p.shops.push({ shopId: e.shopId, openedAge: age, tileId, reputation: openingReputation(state, e.shopId, tileId, e.reputation), staff: 0, family: 0, seq: nextShopSeq(p.shops) })
      break
    }
    case 'closeShop':
      closeShop(state)
      break
    case 'independent':
      p.jobId = 'independent'
      p.rank = 0
      p.careerPoints = 0
      p.changedJobThisTurn = true
      break
    case 'pillar':
      addPillar(p, e.pillar, e.amount)
      break
    case 'partnerIncome':
      if (p.partner) p.partner.income = Math.max(0, p.partner.income + e.amount)
      break
    case 'marry':
      if (p.partner) p.partner.married = true
      state.lifeLog.push({ kind: 'self', age, text: `${p.partner ? PEOPLE[p.partner.personId].name : '相手'}と結婚した` })
      break
    case 'child': {
      // The decision already holds a free name (Codex R-04); stepping again keeps older saves from repeating one.
      const nameIndex = freeChildName(p.children, x)
      p.children.push({ nameIndex, bornAge: age, path: null, shopTileId: null })
      state.lifeLog.push({ kind: 'self', age, text: `${childName(nameIndex)}が生まれた` })
      break
    }
    case 'childPath': {
      const child = childAtPath(state)
      if (!child) break
      child.path = e.path
      if (e.path === 'help_shop') {
        // The shop the player stands in when it has a place, else the first that has one.
        const shop = [...p.shops].find((x) => shopRoom(x) > 0)
        if (shop) {
          shop.family += 1
          child.shopTileId = shop.tileId
          state.lifeLog.push({ kind: 'self', age, text: `${childName(child.nameIndex)}が${SHOPS[shop.shopId].name}を手伝い始めた` })
        }
      }
      break
    }
    case 'grandchild':
      p.grandchildren += 1
      state.lifeLog.push({ kind: 'self', age, text: '孫が生まれた' })
      break
    case 'offerJob':
      // Made into an offer once the choice is settled (resolveLifeEvent).
      break
    case 'tileDamage': {
      const tile = livingTile(p) ?? p.tiles[0]
      if (tile) tile.damage = Math.min(DAMAGE_MAX, tile.damage + e.amount)
      break
    }
    case 'freeLandMove':
      p.freeLandMoveAge = age
      break
    case 'gamble': {
      // The event's hidden roll decides it (rules §15.7.1); nothing about it is shown before choosing.
      const win = hiddenRoll < e.chance
      p.cash -= x
      if (win) p.cash += floorAmount(x * e.multiplier)
      return win ? 'win' : 'lose'
    }
    case 'invest': {
      const bonus = p.network >= STARTUP_NETWORK_MIN || activeFlags(p).has('angel') ? STARTUP_NETWORK_BONUS : 0
      p.cash -= x
      p.luck.invested += x
      p.investment = {
        amount: x,
        investedAge: age,
        turnsLeft: STARTUP_TURNS,
        roll: hiddenRoll,
        chances: { big: STARTUP_OUTCOMES.big.chance + bonus, small: STARTUP_OUTCOMES.small.chance + bonus },
      }
      break
    }
  }
  return null
}

/**
 * Reputation kept within the shop kind's range, the top lowered by the tile's damage: max × (1 − damage / 200)
 * (rules §16.5.1). Rounded to six decimals only to stop float drift: a branch's half share (1.025) keeps its third
 * decimal (backlog CX-5).
 */
function clampReputation(state: GameState, shop: { shopId: ShopId; tileId: number }, value: number): number {
  const r = SHOPS[shop.shopId].reputation
  const damage = state.player.tiles.find((t) => t.tileId === shop.tileId)?.damage ?? 0
  const max = Math.max(r.min, Math.floor(r.max * (1 - damage / VALUE_DAMAGE_DIVISOR) * 100 + 1e-9) / 100)
  return clamp(Math.round(value * REPUTATION_PRECISION) / REPUTATION_PRECISION, r.min, max)
}

/** Six decimals: enough to keep every share of 0.05 steps exact, small enough to wipe float drift. */
const REPUTATION_PRECISION = 1_000_000

/** Reputation a new shop on a tile opens with: the given start, +0.1 for a shopkeeping family (rules §15.3.1). */
function openingReputation(state: GameState, shopId: ShopId, tileId: number, start: number): number {
  return clampReputation(
    state,
    { shopId, tileId },
    start + (state.player.originId === 'modest' ? SHOPKEEPER_ORIGIN_REPUTATION_BONUS : 0),
  )
}

/** Adds study XP to the study focus and levels it up on the spot (rules §4.2). Returns the levels gained. */
function gainStudyXp(state: GameState, xp: number, focus: SkillId = state.player.plan.studyFocus): number {
  const p = state.player
  let ups = 0
  p.studyXp[focus] += xp
  while (p.skills[focus] < SKILL_MAX && p.studyXp[focus] >= studyXpNeeded(p.skills[focus])) {
    p.studyXp[focus] -= studyXpNeeded(p.skills[focus])
    p.skills[focus] += 1
    ups += 1
  }
  if (p.skills[focus] >= SKILL_MAX) p.studyXp[focus] = 0
  return ups
}

// ---------------------------------------------------------------------------
// Time advancement (rules §8, fixed order)
// ---------------------------------------------------------------------------

function advanceTime(state: GameState): GameState {
  const next = structuredClone(state)
  const { player, world } = next
  const rng = new Rng(next.worldRng)
  const personal = new Rng(next.personalRng)
  const fromAge = next.age
  const toAge = fromAge + YEARS_PER_TURN
  const netWorthBefore = netWorth(state)
  const worthBefore = worthParts(state)
  const economyBefore = world.economy
  const networkBefore = player.network
  const news: NewsItem[] = []
  // The personal stream is drawn a fixed number of times every turn, used or not (rules §15.7.1).
  const rolls = drawPersonalRolls(personal)

  // 1. Confirm the plan for these 3 years.
  const plan = player.plan
  const retired = isRetired(fromAge)

  // 2-3. Income and costs under the eras in effect at the start of the turn.
  const fx = eraEffects(state)
  const flows = yearlyFlows(state, plan, fx)
  const salary = flows.salary * YEARS_PER_TURN
  const pension = flows.pension * YEARS_PER_TURN
  const sideIncome = flows.side * YEARS_PER_TURN
  const partnerIncome = flows.partner * YEARS_PER_TURN
  let dividends = 0
  for (const id of INDUSTRY_IDS) {
    const d = floorAmount(player.holdings[id] * world.prices[id] * INDUSTRIES[id].dividendYield)
    player.dividendsReceived[id] += d
    dividends += d
  }
  // Rent from the tiles rented out, at the last turn's price and damage (rules §16.4.1).
  const rents = new Map(player.tiles.filter((t) => t.use === 'rent').map((t) => [t.tileId, tileRent(state, t)]))
  const rent = [...rents.values()].reduce((a, b) => a + b, 0)
  player.cash += salary + pension + sideIncome + dividends + partnerIncome + rent
  const lottery = settleLottery(next, rolls.lottery)
  const investment = settleInvestment(next, toAge)
  const livingCost = flows.living * YEARS_PER_TURN
  player.cash -= livingCost
  const exerciseCost = player.exercising ? EXERCISE_COST_PER_TURN : 0
  player.cash -= exerciseCost
  const interest = player.cash < 0 ? floorAmount(-player.cash * DEBT_INTEREST_RATE) : 0
  player.cash -= interest
  const eraImpact = eraImpactOf(state, plan, flows)
  for (const era of activeEras(state.world)) {
    const without = eraImpactOf(state, plan, yearlyFlows(state, plan, eraEffects(state, era.key)))
    const rec = openEraRecord(next, era.kind, era.id)
    if (!rec) continue
    rec.impact += eraImpact.total - without.total
    if (!rec.jobIds.includes(state.player.jobId)) rec.jobIds.push(state.player.jobId)
  }

  // 4. Growth: study, network, career (one rank per turn at most).
  const focus = plan.studyFocus
  const studyXp = floorAmount(
    (plan.study * (player.retraining ? 2 : 1) + (player.pcTurnsLeft > 0 ? PC_STUDY_XP : 0)) *
      modifierMultiplier(player, 'study'),
  )
  const skillUps: SkillId[] = Array.from({ length: gainStudyXp(next, studyXp) }, () => focus)
  if (skillUps.length > 0) {
    next.lifeLog.push({ kind: 'self', age: fromAge, text: `${SKILLS[focus].name}を学び、${player.skills[focus]} になった` })
  }
  player.network = Math.min(
    NETWORK_MAX,
    floorAmount(player.network * (1 - NETWORK_DECAY)) + networkGain(player.skills, plan.network),
  )
  let promotedTo: number | null = null
  if (!retired && isCompanyJob(player.jobId)) {
    player.careerPoints += plan.work
    const r = RANKS[player.rank + 1]
    if (r && player.careerPoints >= careerPointsNeeded(player, r.careerPoints) && player.skills.social >= r.minSocial) {
      player.rank += 1
      promotedTo = player.rank
      if (player.rank > player.peakRank) {
        player.peakRank = player.rank
        player.peakRankJobId = player.jobId
      }
      next.lifeLog.push({ kind: 'self', age: toAge, text: `${JOBS[player.jobId].name}で${r.name}に昇進した` })
    }
  }
  // Pillars drift after growth (rules §17.2).
  const pillarsBefore = { ...player.pillars }
  const pillarSteps = pillarDrift(next, plan, fromAge, promotedTo !== null)
  for (const step of pillarSteps) addPillar(player, step.pillar, step.amount)

  // Each shop's reputation moves with its hours, the hired people's included (rules §20.3).
  const reputationBefore = player.shops.map((s) => s.reputation)
  for (const shop of player.shops) {
    const r = SHOPS[shop.shopId].reputation
    const hours = shopHours(shop, ownShopHours(player, plan, shop))
    const delta = hours >= r.growHours ? r.growStep : hours <= r.shrinkHours ? -r.shrinkStep : 0
    shop.reputation = clampReputation(next, shop, shop.reputation + delta)
  }

  // 5. Economy transition; age trends (a trend may start its follow-up); advance shift stages.
  world.economy = rng.weighted(ECONOMY_ORDER.map((e) => [e, ECONOMY[economyBefore].next[e]] as const))
  const keptTrends: ActiveTrend[] = []
  const followUps: TrendId[] = []
  for (const t of world.trends) {
    if (t.turnsLeft - 1 > 0) {
      keptTrends.push({ ...t, turnsLeft: t.turnsLeft - 1 })
      continue
    }
    news.push({ kind: 'trend', trendId: t.trendId, text: `${TRENDS[t.trendId].name}が終わった` })
    const rec = openEraRecord(next, 'trend', t.trendId)
    if (rec) rec.endAge = toAge
    const follow = TRENDS[t.trendId].next
    if (follow) followUps.push(follow)
  }
  world.trends = keptTrends
  for (const id of followUps) startTrend(next, id, toAge, news)
  for (const s of world.shifts) {
    if (s.turnsToNext === null) continue
    const def = SHIFTS[s.shiftId]
    s.turnsToNext -= 1
    if (s.turnsToNext === 0) {
      s.stage += 1
      s.turnsToNext = s.stage < def.stages.length ? def.stages[s.stage - 1].turns : null
      const stage = def.stages[s.stage - 1]
      news.push({ kind: 'shift', shiftId: s.shiftId, text: `${def.name}が「${stage.name}」の段階に入った` })
      next.lifeLog.push({ kind: 'world', age: toAge, text: `${def.name}が「${stage.name}」の段階に入った` })
      const rec = openEraRecord(next, 'shift', s.shiftId)
      if (rec) rec.stage = s.stage
    } else if (s.turnsToNext === 1) {
      // Preview one turn ahead of the next stage (life-shock spec §7.2).
      news.push({ kind: 'shift', shiftId: s.shiftId, text: def.stages[s.stage].preview })
    }
  }

  // 6. Event disclosure: resolve leads reaching 0 and start eras; follow-ups for the rest.
  const eventMods: Record<IndustryId, number> = { tech: 0, energy: 0, construction: 0, consumer: 0 }
  const townEvents: TownEventReport[] = []
  const vigor: VigorReport = { before: world.town.vigor, after: world.town.vigor, steps: [] }
  const stillActive: ActiveEvent[] = []
  for (const active of world.activeEvents) {
    const def = EVENTS[active.eventId]
    const remaining = active.leadRemaining - 1
    if (remaining > 0) {
      stillActive.push({ ...active, leadRemaining: remaining })
      const clue = giveClue(player, active, 'followup')
      news.push({ kind: 'followup', eventId: active.eventId, text: def.outcomes[clue].clue, omenText: def.omen })
      continue
    }
    const outcome = def.outcomes[active.outcomeIndex]
    for (const [id, mod] of Object.entries(outcome.modifiers) as [IndustryId, number][]) eventMods[id] += mod
    if (outcome.forceRecession) world.economy = 'recession'
    const yearsAgo = toAge - active.omenAge
    next.eventRecords.push({
      eventId: active.eventId,
      omenText: def.omen,
      outcomeText: outcome.text,
      omenAge: active.omenAge,
      resolvedAge: toAge,
      waves: wavesOf(outcome.modifiers, player.holdings),
    })
    news.push({
      kind: 'result',
      eventId: active.eventId,
      text: outcome.text,
      omenText: def.omen,
      yearsAgo,
      tone: toneOf(outcome.modifiers),
    })
    // Holdings note only the first time the same note would appear in the life log (avoids repeated lines).
    const exposure = exposureText(state, outcome.modifiers)
    const seen = exposure !== '' && next.lifeLog.some((e) => e.text.endsWith(exposure))
    // A town event's line also says what it did to the player's tiles (rules §16.6).
    // Every land's town that the event belongs to changes; only the one lived in reports (rules §21.3.1).
    let townReport: TownEventReport | null = null
    for (const land of LAND_IDS) {
      if (!LANDS[land].townEvents.includes(active.eventId)) continue
      const effects = landTownEffects(land, active.eventId, active.outcomeIndex)
      if (effects && land === player.land) {
        townReport = applyTownEffects(next, active.eventId, active.outcomeIndex, effects)
        for (const e of effects) if (e.kind === 'vigor') vigor.steps.push({ reason: e.reason, amount: e.amount })
      } else if (effects) changeTown(townOf(world, player, land), effects)
      if (LANDS[land].siteEvent === active.eventId) townOf(world, player, land).stationSite = null
    }
    if (townReport) townEvents.push(townReport)
    // Another land's town event that happened reaches here as news (rules §21.4).
    if (active.outcomeIndex === 0 && OTHER_LAND_NEWS_EVENTS.includes(active.eventId) && !LANDS[player.land].townEvents.includes(active.eventId)) {
      news.push({ kind: 'land', eventId: active.eventId, text: otherLandNewsLine(active.eventId as OtherLandNewsId) })
      player.landNewsAge = toAge
    }
    next.lifeLog.push({
      kind: 'world',
      age: toAge,
      // Read in the land lived in (rules §21.3): by the sea the big store is a shipping company's warehouse.
      text: `${yearsAgo}年前の「${landEventWords(player.land, active.eventId)?.omen ?? def.omen}」→ ${townReport ? townEventLine(townReport, player.land) : (landEventWords(player.land, active.eventId)?.outcomes[active.outcomeIndex]?.text ?? outcome.text)}${seen ? '' : exposure}`,
    })
    if (outcome.trend) startTrend(next, outcome.trend, toAge, news)
    if (outcome.shift) startShift(next, outcome.shift, toAge, news)
  }
  world.activeEvents = stillActive
  player.clues = player.clues.filter((c) => stillActive.some((a) => a.eventId === c.eventId && a.omenAge === c.omenAge))

  // 7. Price update (rules §7.2): economy + era growth + event modifiers + noise.
  const growth = eraEffects(next).industryGrowth
  const priceChanges = {} as Record<IndustryId, PriceChange>
  let holdingsPnl = 0
  for (const id of INDUSTRY_IDS) {
    const params = industryParams(world.nationId, id)
    const noise = rng.range(-params.volatility, params.volatility)
    const rate = clamp(
      params.baseGrowth + ECONOMY[world.economy].modifier + growth[id] + eventMods[id] + noise,
      PRICE_CHANGE_MIN,
      PRICE_CHANGE_MAX,
    )
    const before = world.prices[id]
    const after = Math.max(1, Math.floor(before * (1 + rate)))
    world.prices[id] = after
    priceChanges[id] = { before, after, held: player.holdings[id] }
    holdingsPnl += (after - before) * player.holdings[id]
  }
  if (world.economy !== economyBefore) {
    news.unshift({
      kind: 'economy',
      text: `景気が「${ECONOMY[economyBefore].name}」から「${ECONOMY[world.economy].name}」に変わった`,
    })
  }

  // After 7: shop profit under this turn's world (eras, economy, resolved events) (rules §15.8).
  const shopReports: ShopReport[] = player.shops.map((shop, i) => {
    const ownHours = ownShopHours(player, plan, shop)
    const { flow, factors } = shopFlow(next, shop, eventMods)
    const year = shopYear(next, shop, ownHours, flow)
    return {
      shopId: shop.shopId,
      tileId: shop.tileId,
      hours: shopHours(shop, ownHours),
      ownHours,
      staff: shop.staff,
      sales: year.sales * YEARS_PER_TURN,
      fixedCost: year.fixedCost * YEARS_PER_TURN,
      profit: year.profit * YEARS_PER_TURN,
      reputationBefore: reputationBefore[i],
      reputationAfter: shop.reputation,
      flow,
      flowFactors: factors,
    }
  })
  for (const r of shopReports) player.cash += r.profit

  // After 7: the town's market, with always MARKET_DRAWS world draws (rules §20.2.3, §20.5).
  const market = townMarket(next, rng, toAge)

  // 8. Personal events: a proposal (rules §15.11), layoff, offer (rules §10.3), then a life event (rules §15.7).
  let propose: { success: boolean } | null = null
  if (player.actionsThisTurn.includes('propose') && player.partner?.status === 'dating') {
    const chance = proposeChance(player.skills)
    const success = rolls.propose < chance
    propose = { success }
    if (success) {
      // The partner's income comes from the same roll, uniform within the success range.
      // The range is the partner type's (rules §19.3).
      const u = rolls.propose / chance
      const { incomeMin, incomeMax } = PARTNER_TYPES[player.partner.type]
      const income = Math.floor((incomeMin + u * (incomeMax - incomeMin)) / 10) * 10
      player.partner = { ...player.partner, status: 'living', since: toAge, income }
      raiseFlag(next, 'partnered', null, toAge)
      // The line 出会い → 交際 → 一緒に暮らす ends at the proposal (rules §15.12, backlog F-2).
      const origin = linkOrigin(player, 'met')
      if (activeFlags(player).has('met') && origin) {
        player.actionLinks.push({ actionId: 'propose', age: toAge, links: ['met'], origins: { met: origin } })
      }
      next.lifeLog.push({ kind: 'self', age: toAge, text: '一緒に暮らそうと言い、二人で暮らし始めた' })
    } else {
      player.proposeWait = PROPOSE_RETRY_TURNS + 1
      next.lifeLog.push({ kind: 'self', age: toAge, text: '一緒に暮らそうと言ったが、まだ早いと言われた' })
    }
  }
  const { layoff: layoffRoll, offer: offerRoll } = rolls
  if (!isRetired(toAge) && toAge < END_AGE && isCompanyJob(player.jobId) && !player.retraining) {
    // Eras and recession overlap by taking the max (rules §10.3).
    const risk = Math.max(
      eraEffects(next).layoffRisk[player.jobId] ?? 0,
      world.economy === 'recession' ? RECESSION_LAYOFF_RISK : 0,
    )
    const offers = JOB_IDS.filter(
      (id) => id !== 'clerk' && id !== player.jobId && meetsJobRequirement(id, player.skills),
    )
    if (layoffRoll < risk) {
      const lost = player.jobId
      const income = annualIncome(next)
      player.preLayoffIncome = income.salary + income.side
      player.laidOffAt = toAge
      player.decision = layoffDecision(lost, player.skills)
      player.jobId = 'unemployed'
      player.rank = 0
      player.careerPoints = 0
      news.push({ kind: 'personal', text: `勤め先の人員削減で、${JOBS[lost].name}の職を失った` })
      next.lifeLog.push({ kind: 'self', age: toAge, text: `${JOBS[lost].name}の職を失った` })
    } else if (offers.length > 0 && offerRoll < offerChance(player)) {
      const best = offers.reduce((a, b) => (salaryAt(next, b, player.rank) > salaryAt(next, a, player.rank) ? b : a))
      player.decision = {
        kind: 'offer',
        jobId: best,
        options: [
          ...offers.map((id) => ({ id: 'accept', available: true, jobId: id as JobId })),
          { id: 'decline', available: true },
        ],
      }
      news.push({ kind: 'personal', text: '知人の紹介で、引き抜きの誘いが来た' })
    }
  }
  let lifeEvent: LifeEventId | null = null
  if (!player.decision && toAge < END_AGE) {
    next.age = toAge // conditions and amounts read the age the player reaches
    // A child who turns 20 chooses a path instead of the draw; the rolls are drawn all the same (rules §20.4.3).
    const drawn = childAtPath(next) ? lifeEventDecision(next, 'child_path', rolls.eventAmount) : drawLifeEvent(next, rolls)
    next.age = fromAge
    if (drawn) {
      lifeEvent = drawn.eventId
      player.decision = drawn
      player.eventRoll = rolls.hidden
      const links = drawn.links ?? []
      if (links.includes('checked') && player.checkupAge !== null) {
        raiseFlag(next, 'checked', null, player.checkupAge, 'checkup')
      }
      const origins: Partial<Record<FlagId, LinkOrigin>> = {}
      for (const flag of links) {
        const origin = linkOrigin(player, flag)
        if (origin) origins[flag] = origin
      }
      player.lifeEvents.push({ eventId: drawn.eventId, age: toAge, optionId: null, links, origins })
      if (drawn.eventId === 'illness') player.health.illnesses += 1
      if (drawn.eventId === 'accident') player.health.accidents += 1
      const x = drawn.amount ?? 0
      news.push({ kind: 'personal', text: LIFE_EVENT_TEXT[drawn.eventId].body(x) })
    }
  }
  const size = lifeEvent ? LIFE_EVENTS[lifeEvent].size : null
  player.turnsSinceBigEvent = size === 'big' || size === 'mega' ? 0 : player.turnsSinceBigEvent + 1

  // 9. Next omen: only events whose outcome can still come out before 80 (rules §10).
  if (toAge < END_AGE) news.push(...drawOmen(world, player, rng, toAge, false))

  // 10. Age, per-turn counters, retraining ends, milestones, end check.
  next.age = toAge
  player.pendingTraining = null
  player.changedJobThisTurn = false
  player.lotteryStake = 0
  player.actionsThisTurn = []
  player.proposeWait = Math.max(0, player.proposeWait - 1)
  player.checkupTurnsLeft = Math.max(0, player.checkupTurnsLeft - 1)
  if (player.exercising) {
    player.exerciseTurns += 1
    player.health.exerciseTurns += 1
  }
  player.regionTurns += 1
  player.sharpEyeTurnsLeft = Math.max(0, player.sharpEyeTurnsLeft - 1)
  player.fitTurnsLeft = Math.max(0, player.fitTurnsLeft - 1)
  player.pillarHistory.push({ ...player.pillars })
  // Town: prices follow the updated construction price; buildings wear (rules §16.4.1).
  const damageBefore = new Map(player.tiles.map((t) => [t.tileId, t.damage]))
  for (const t of player.tiles) {
    if (DISTRICTS[world.town.layout[t.tileId]].building) t.damage = Math.min(DAMAGE_MAX, t.damage + DAMAGE_PER_TURN)
  }
  // The town's vigor (rules §20.2.1): after the wear, so a building that just reached 50 no longer counts.
  const steps = vigorSteps(next)
  vigor.steps.push(...steps)
  world.town.vigor = clampVigor(world.town.vigor + steps.reduce((sum, x) => sum + x.amount, 0))
  vigor.after = world.town.vigor
  // The dream waits for the end of the advance, after the trades (Codex D-02).
  checkLifeMilestones(next, false)
  const tileReports: TileReport[] = player.tiles.map((t) => {
    return {
      tileId: t.tileId,
      rent: rents.get(t.tileId) ?? 0,
      damageBefore: damageBefore.get(t.tileId)!,
      damageAfter: t.damage,
      priceBefore: tilePrice(state, t.tileId),
      priceAfter: tilePrice(next, t.tileId),
    }
  })
  if (player.exerciseTurns >= FIT_TURNS) raiseFlag(next, 'fit', null, toAge)
  if (player.regionTurns >= REGION_FLAG_TURNS && player.region === 'rural') raiseFlag(next, 'local_roots', null, toAge)
  if (player.regionTurns >= REGION_FLAG_TURNS && player.region === 'city') raiseFlag(next, 'city_network', null, toAge)
  player.modifiers = player.modifiers
    .map((m) => ({ ...m, turnsLeft: m.turnsLeft - 1 }))
    .filter((m) => m.turnsLeft > 0)
  player.pcTurnsLeft = Math.max(0, player.pcTurnsLeft - 1)
  if (player.investment) player.investment.turnsLeft -= 1
  if (player.retraining) {
    player.retraining = false
    player.jobId = 'clerk'
    player.rank = 0
    player.careerPoints = 0
    next.lifeLog.push({ kind: 'self', age: toAge, text: '学び直しを終え、事務職として働き始めた' })
  }
  if (!retired && isRetired(toAge)) {
    next.lifeLog.push({ kind: 'self', age: toAge, text: `${JOBS[player.jobId].name}を退き、年金生活に入った` })
  }
  checkMilestones(next, { dividends, sideIncome, livingCost, beforeRetirement: !retired })

  // Last of step 10: trade toward the portfolio policy at the new prices; not on the final advance,
  // where it would only cost fees (rules §18.2).
  const portfolioReport = player.portfolio && toAge < END_AGE ? rebalance(next) : null

  // The dream's gates after every milestone of the turn (FIRE, ranks) and after the trades, so the net worth is
  // the one reported (Codex D-02); its deadline after the end check (rules §22.2).
  const gatesBefore = state.player.dream.gateAges.length
  const rivalLines: string[] = []
  checkDream(next, rivalLines)
  if (toAge >= END_AGE) {
    next.finished = true
    player.decision = null
    for (const active of world.activeEvents) {
      next.lifeLog.push({ kind: 'world', age: toAge, text: `「${EVENTS[active.eventId].omen}」の結末を見ないまま人生を終えた` })
    }
    checkDreamDeadline(next)
    rivalLines.push(...checkRival(next))
    next.lifeLog.push({ kind: 'self', age: toAge, text: '80歳で人生の幕を閉じた' })
  } else {
    checkDreamDeadline(next)
    rivalLines.push(...checkRival(next))
  }
  // The report keeps this advance's gates: ones passed by later actions at the same age are not its own (Codex D-03).
  const dreamReport = {
    passed: Array.from({ length: player.dream.gateAges.length - gatesBefore }, (_, k) => gatesBefore + k),
    missed: player.dream.missedAge === toAge,
    rival: rivalLines,
  }

  next.worldRng = rng.state
  next.personalRng = personal.state
  next.news = news
  next.history.push(record(next))
  next.lastReport = {
    fromAge,
    toAge,
    salary,
    pension,
    sideIncome,
    dividends,
    livingCost,
    interest,
    skillUps,
    trainedSkill: skillUps[0] ?? null,
    promotedTo,
    networkBefore,
    networkAfter: player.network,
    partnerIncome,
    shops: shopReports,
    town: { rent, tiles: tileReports, events: townEvents, vigor, market },
    portfolio: portfolioReport,
    pillars: { before: pillarsBefore, after: { ...player.pillars }, steps: pillarSteps },
    lottery,
    investment,
    lifeEvent,
    propose,
    exerciseCost,
    eraImpact,
    economyBefore,
    economyAfter: world.economy,
    priceChanges,
    holdingsPnl,
    netWorthBefore,
    netWorthAfter: netWorth(next),
    worth: { before: worthBefore, after: worthParts(next) },
    dream: dreamReport,
  }
  return next
}

interface PersonalRolls {
  layoff: number
  offer: number
  eventSize: number
  eventPick: number
  eventAmount: number
  hidden: number
  lottery: number
  propose: number
}

/** Personal draws per time advance, always in this order (rules §15.7.1). */
export const PERSONAL_DRAWS_PER_TURN = 8

function drawPersonalRolls(personal: Rng): PersonalRolls {
  return {
    layoff: personal.next(),
    offer: personal.next(),
    eventSize: personal.next(),
    eventPick: personal.next(),
    eventAmount: personal.next(),
    hidden: personal.next(),
    lottery: personal.next(),
    propose: personal.next(),
  }
}

/** Pays out this turn's lottery ticket at step 2 (rules §15.6). Mutates `state`. */
function settleLottery(state: GameState, roll: number) {
  const p = state.player
  const stake = p.lotteryStake
  if (stake <= 0) return null
  let edge = 0
  for (const prize of LOTTERY_PRIZES) {
    edge += prize.probability
    if (roll < edge) {
      const payout = floorAmount(stake * prize.multiplier)
      p.cash += payout
      p.luck.lotteryWon += payout
      if (prize.multiplier >= 5) state.lifeLog.push({ kind: 'self', age: state.age, text: `宝くじの${prize.name}が当たった（${num(payout)}万Cr）` })
      return { stake, payout, prize: prize.name }
    }
  }
  return { stake, payout: 0, prize: null }
}

/** Resolves a startup stake on its last advance, at step 2 (rules §15.7.4). Mutates `state`. */
function settleInvestment(state: GameState, age: number) {
  const p = state.player
  const inv = p.investment
  if (!inv || inv.turnsLeft > 1) return null
  const multiplier =
    inv.roll < inv.chances.big
      ? STARTUP_OUTCOMES.big.multiplier
      : inv.roll < inv.chances.big + inv.chances.small
        ? STARTUP_OUTCOMES.small.multiplier
        : 0
  const payout = floorAmount(inv.amount * multiplier)
  p.cash += payout
  p.luck.investReturned += payout
  p.investment = null
  if (multiplier >= STARTUP_OUTCOMES.big.multiplier) {
    p.network = Math.min(NETWORK_MAX, p.network + ANGEL_NETWORK_BONUS)
    raiseFlag(state, 'angel', 'startup_invite', age)
  }
  state.lifeLog.push({
    kind: 'self',
    age,
    text:
      multiplier === 0
        ? `${inv.investedAge}歳で出資した会社は、うまくいかなかった`
        : `${inv.investedAge}歳で出資した会社が${multiplier >= STARTUP_OUTCOMES.big.multiplier ? '大きく育ち' : '育ち'}、${num(payout)}万Crが戻った`,
  })
  return { amount: inv.amount, payout, multiplier }
}

/** Chance of a big life event this turn: base + per turn since the last one, capped (rules §15.7.1). */
export function bigEventChance(turnsSinceBigEvent: number): number {
  return Math.min(BIG_EVENT_MAX, BIG_EVENT_BASE + BIG_EVENT_PER_TURN * turnsSinceBigEvent)
}

/**
 * Flags in effect now: raised flags, except state flags whose state has ended
 * (local_roots / city_network need the region, partnered needs living together) (rules §15.12).
 */
export function activeFlags(player: PlayerState): Set<FlagId> {
  const active = new Set<FlagId>(player.flags.map((f) => f.id))
  const settled = player.regionTurns >= REGION_FLAG_TURNS
  if (!(settled && player.region === 'rural')) active.delete('local_roots')
  if (!(settled && player.region === 'city')) active.delete('city_network')
  if (player.partner?.status !== 'living') active.delete('partnered')
  else active.add('partnered')
  return active
}

/** Records a flag the first time it is raised (mutates `state`). */
function raiseFlag(
  state: GameState,
  id: FlagId,
  eventId: LifeEventId | null,
  age: number = state.age,
  actionId?: LifeActionId,
) {
  if (!state.player.flags.some((f) => f.id === id)) {
    state.player.flags.push({ id, age, eventId, ...(actionId ? { actionId } : {}) })
  }
}

/**
 * Where a link through `flag` starts now. Usually where the flag was first raised; `met` starts at the
 * meeting with the current partner and `checked` at the latest checkup, since both can happen again.
 */
function linkOrigin(player: PlayerState, flag: FlagId): LinkOrigin | null {
  if (flag === 'met') {
    const meet = player.lifeEvents.findLast((e) => e.eventId === 'meet' && e.optionId === 'date')
    return meet ? { age: meet.age, eventId: 'meet', actionId: null } : null
  }
  if (flag === 'checked') {
    return player.checkupAge === null ? null : { age: player.checkupAge, eventId: null, actionId: 'checkup' }
  }
  const f = player.flags.find((x) => x.id === flag)
  return f ? { age: f.age, eventId: f.eventId, actionId: f.actionId ?? null } : null
}

/**
 * Lines for the result screen: each life event a flag made more likely, with where the flag came from
 * (rules §15.12). `from.eventId` is null when an action or a state raised the flag.
 */
export function lifeLinks(state: GameState): {
  flag: FlagId
  from: LinkOrigin
  to:
    | { kind: 'event'; age: number; eventId: LifeEventId; optionId: string | null }
    | { kind: 'action'; age: number; actionId: LifeActionId }
}[] {
  const { lifeEvents, actionLinks } = state.player
  const toEvents = lifeEvents.flatMap((e) =>
    e.links.flatMap((flag) => {
      const from = e.origins[flag]
      return from
        ? [{ flag, from, to: { kind: 'event' as const, age: e.age, eventId: e.eventId, optionId: e.optionId } }]
        : []
    }),
  )
  const toActions = actionLinks.flatMap((a) =>
    a.links.flatMap((flag) => {
      const from = a.origins[flag]
      return from ? [{ flag, from, to: { kind: 'action' as const, age: a.age, actionId: a.actionId } }] : []
    }),
  )
  return [...toEvents, ...toActions].sort((x, y) => x.to.age - y.to.age)
}

/** Chance of a job offer: network / 400, × 1.5 for a while after exposing a scam (rules §10.3, §15.12). */
export function offerChance(player: PlayerState): number {
  return (player.network / OFFER_NETWORK_DIVISOR) * (player.sharpEyeTurnsLeft > 0 ? SHARP_EYE_OFFER_MULTIPLIER : 1)
}

/** Flags that raise this event's weight now (rules §15.12). */
export function eventLinks(state: GameState, eventId: LifeEventId): FlagId[] {
  const flags = activeFlags(state.player)
  const famed = state.player.shops.some((s) => s.reputation >= 1.5 - 1e-9)
  return LINK_WEIGHTS.filter(
    (l) =>
      l.eventId === eventId &&
      flags.has(l.flag) &&
      (l.when !== 'shopReputation15' || famed),
  )
    .map((l) => l.flag)
    .concat(
      // An illness while a checkup still works is found early (rules §15.12 checked).
      LINE_ONLY_LINKS.filter((l) => l.eventId === eventId && l.flag === 'checked' && state.player.checkupTurnsLeft > 0).map(
        (l) => l.flag,
      ),
    )
}

/** Weight of a life event among its candidates: base 1 × region × flags × checkup × exercise (rules §15.11–12). */
export function lifeEventWeight(state: GameState, eventId: LifeEventId): number {
  const p = state.player
  let w = (REGIONS[p.region].eventWeight[eventId] ?? 1) * (LAND_EVENT_WEIGHTS[eventId] ?? 1)
  const links = eventLinks(state, eventId)
  for (const l of LINK_WEIGHTS) if (l.eventId === eventId && links.includes(l.flag)) w *= l.multiplier
  if (eventId === 'illness' && p.checkupTurnsLeft > 0) w *= CHECKUP_ILLNESS_WEIGHT
  if ((eventId === 'illness' || eventId === 'accident') && p.exercising) w *= EXERCISE_WEIGHT
  if (eventId === 'illness' && !p.exercising && p.fitTurnsLeft > 0) w *= FIT_ILLNESS_WEIGHT
  // Pillars (rules §17.3).
  if (eventId === 'illness') {
    const band = HEALTH_ILLNESS_WEIGHT.find((b) => p.pillars.health < b.below)
    if (band) w *= band.multiplier
    else if (p.pillars.health >= HEALTH_GOOD) w *= HEALTH_GOOD_ILLNESS_WEIGHT
  }
  if (p.pillars.bonds >= BONDS_HIGH && BONDS_HIGH_EVENTS.includes(eventId)) w *= BONDS_HIGH_WEIGHT
  if (p.pillars.bonds < BONDS_LOW && eventId === 'meet') w *= BONDS_LOW_MEET_WEIGHT
  // The partner's type, while dating or living together (rules §19.3).
  if (p.partner) w *= PARTNER_TYPES[p.partner.type].eventWeights[eventId] ?? 1
  return w
}

// --- pillars (rules §17) ---

/** Adds to a pillar and clamps it to 0–100 (mutates). */
function addPillar(player: PlayerState, pillar: PillarId, amount: number) {
  player.pillars[pillar] = Math.min(PILLAR_MAX, Math.max(PILLAR_MIN, player.pillars[pillar] + amount))
}

/** Career points a promotion needs: 10% fewer (floored) with high purpose (rules §17.3). */
function careerPointsNeeded(player: PlayerState, points: number): number {
  return player.pillars.purpose >= PURPOSE_HIGH ? Math.floor(points * PURPOSE_HIGH_CAREER) : points
}

/** The drift rows that apply this time advance, in table order (rules §17.2). `age` is the age at its start. */
function pillarDrift(state: GameState, plan: Plan, age: number, promoted: boolean): PillarStep[] {
  const p = state.player
  const home = livingTile(p)
  const district = home ? state.world.town.layout[home.tileId] : null
  const near = home ? neighborTiles(home.tileId) : []
  const overwork = plan.work >= OVERWORK_HOURS
  const applies: Record<Exclude<DriftWhen, 'otherwise'>, boolean> = {
    always: true,
    devoted: plan.shop >= DEVOTED_SHOP_HOURS || plan.side >= DEVOTED_SIDE_HOURS,
    age40: age >= 40,
    age60: age >= 60,
    overwork,
    exercising: p.exercising,
    livesFactory: district === 'factory',
    livesQuiet: district === 'homes' || district === 'outskirts',
    nearFactory: district !== null && district !== 'factory' && near.some((id) => state.world.town.layout[id] === 'factory'),
    nearOwnShop: p.shops.some((s) => near.includes(s.tileId)),
    learning: plan.study + plan.side + plan.shop >= LEARNING_HOURS,
    promoted,
    unemployed: p.jobId === 'unemployed',
    overworkNoPromotion: overwork && !promoted,
    retiredIdle: isRetired(age) && plan.study + plan.network + plan.side + plan.shop === 0,
    livingTogether: p.partner?.status === 'living',
    dating: p.partner?.status === 'dating',
    networkTime: plan.network >= NETWORK_TIME_HOURS,
    partnerLocal: p.partner?.type === 'local',
    townFigure: isTownFigure(state),
    childrenYoung: youngChildren(state) > 0,
    childNear: p.children.some((c) => c.path === 'help_shop'),
    grandchildren: p.grandchildren > 0,
    partnerVenture: p.partner?.type === 'venture',
    partnerSteady: p.partner?.type === 'steady',
  }
  const steps: PillarStep[] = []
  for (const row of PILLAR_DRIFT) {
    const hit =
      row.when === 'otherwise' ? !steps.some((x) => x.pillar === row.pillar) : applies[row.when]
    if (hit) steps.push({ pillar: row.pillar, amount: row.amount, reason: row.when })
  }
  // The land lived in pulls on the pillars every time advance (rules §21.3); the town has no pull.
  for (const d of LANDS[p.land].pillarDrift) {
    if (age >= (d.minAge ?? 0)) steps.push({ pillar: d.pillar, amount: d.amount, reason: 'land' })
  }
  return steps
}

/** An offer for the best-paying company job other than the current one the player qualifies for, or null. */
function otherJobOffer(state: GameState): PendingDecision | null {
  const p = state.player
  const jobs = JOB_IDS.filter((id) => isCompanyJob(id) && id !== p.jobId && meetsJobRequirement(id, p.skills))
  if (jobs.length === 0) return null
  const best = jobs.reduce((a, b) => (salaryAt(state, b, rankFor(state, b)) > salaryAt(state, a, rankFor(state, a)) ? b : a))
  return {
    kind: 'offer',
    jobId: best,
    options: [
      { id: 'accept', available: true, jobId: best },
      { id: 'decline', available: true },
    ],
  }
}

/** Average of a pillar over the life so far, floored (rules §17.5). */
export function pillarAverage(state: GameState, pillar: PillarId): number {
  const h = state.player.pillarHistory
  return Math.floor(h.reduce((sum, x) => sum + x[pillar], 0) / h.length)
}

/** False once an event happened twice, or within the cooldown after it happened (rules §15.7.1, R-3). */
export function canRecur(state: GameState, eventId: LifeEventId): boolean {
  const past = state.player.lifeEvents.filter((e) => e.eventId === eventId)
  // Up to three children (rules §20.4.3): the child event may come as often as that.
  const max = eventId === 'child' ? CHILDREN_MAX : LIFE_EVENT_MAX_PER_LIFE
  return (
    past.length < max &&
    past.every((e) => state.age - e.age > LIFE_EVENT_COOLDOWN_TURNS * YEARS_PER_TURN)
  )
}

/** Picks an index by weight with a given roll in [0, 1). */
function pickWeighted(weights: readonly number[], roll: number): number {
  const total = weights.reduce((a, b) => a + b, 0)
  let r = roll * total
  for (let i = 0; i < weights.length; i++) {
    if (r < weights[i]) return i
    r -= weights[i]
  }
  return weights.length - 1
}

/**
 * Draws the life event for this advance from the fixed rolls (rules §15.7.1).
 * One size roll: [0, big×mega share) mega, [.., big) big, then small with 40% of the rest.
 * Mega falls back to big when no mega event qualifies.
 */
function drawLifeEvent(state: GameState, rolls: PersonalRolls): (PendingDecision & { eventId: LifeEventId }) | null {
  const big = bigEventChance(state.player.turnsSinceBigEvent)
  const r = rolls.eventSize
  const sizes: LifeEventSize[] =
    r < big * MEGA_EVENT_SHARE ? ['mega', 'big'] : r < big ? ['big'] : r < big + (1 - big) * SMALL_EVENT_CHANCE ? ['small'] : []
  const ctx = eventContext(state)
  const eligible = (id: LifeEventId) => LIFE_EVENTS[id].condition(ctx) && canRecur(state, id)
  // Seeking a partner: unless a big event actually happens, the event is a meeting (rules §15.11, §15.13).
  const seeking = state.player.actionsThisTurn.includes('seek_partner') && eligible('meet')
  for (const size of sizes) {
    if (size === 'small' && seeking) break
    const candidates = LIFE_EVENT_IDS.filter((id) => LIFE_EVENTS[id].size === size && eligible(id))
    const weights = candidates.map((id) => lifeEventWeight(state, id))
    if (candidates.length === 0 || weights.every((w) => w <= 0)) continue
    return lifeEventDecision(state, candidates[pickWeighted(weights, rolls.eventPick)], rolls.eventAmount)
  }
  return seeking ? lifeEventDecision(state, 'meet', rolls.eventAmount) : null
}

/**
 * The pending decision for a life event in the given state: amount X from `amountRoll`,
 * options marked available by their conditions (rules §15.7). Exported for tests and tools.
 */
/**
 * The roll's name, or the next one not taken by a sibling (Codex D-04). Set when the event is drawn, so the news,
 * the dialog and the birth all use the same name (Codex R-04).
 */
function freeChildName(children: readonly Child[], roll: number): number {
  const taken = new Set(children.map((c) => c.nameIndex))
  let nameIndex = roll
  for (let k = 0; k < CHILDREN.length && taken.has(nameIndex); k++) nameIndex = (nameIndex + 1) % CHILDREN.length
  return nameIndex
}

export function lifeEventDecision(
  state: GameState,
  eventId: LifeEventId,
  amountRoll: number,
): PendingDecision & { eventId: LifeEventId } {
  const def = LIFE_EVENTS[eventId]
  const ctx = eventContext(state)
  const p = state.player
  // A meeting offers people instead of a single 'date' option; it has no amount, so its roll picks them (rules §19.2).
  const options =
    eventId === 'meet'
      ? [
          ...meetCandidates(state, amountRoll).map((personId) => ({ id: 'date', available: true, personId })),
          ...def.options.filter((o) => o.id !== 'date').map((o) => ({ id: o.id, available: o.requires ? o.requires(ctx) : true })),
        ]
      : def.options.map((o) => ({ id: o.id, available: o.requires ? o.requires(ctx) : true }))
  let costs = eventId === 'illness' && p.checkupTurnsLeft > 0 ? CHECKUP_ILLNESS_COST : 1
  if (eventId === 'illness' && p.partner) costs *= PARTNER_TYPES[p.partner.type].illnessCost
  return {
    kind: 'event',
    jobId: p.jobId,
    eventId,
    amount:
      eventId === 'child_path'
        ? (childAtPath(state)?.nameIndex ?? 0)
        : eventId === 'child'
          ? freeChildName(p.children, def.amount ? def.amount(ctx, amountRoll) : 0)
          : def.amount
            ? def.amount(ctx, amountRoll)
            : 0,
    studyFocus: p.plan.studyFocus,
    options,
    ...(costs !== 1 ? { costMultiplier: costs } : {}),
    links: eventLinks(state, eventId),
  }
}

/** A person's age as shown now: they are about as old as the player, never under 20 (rules §19.3). */
export function personAge(state: GameState, personId: PersonId): number {
  return Math.max(PERSON_AGE_MIN, state.age + PEOPLE[personId].age - PERSON_AGE_BASE)
}

/** People of a partner type the player could meet: the preferred gender, never dated before (rules §19.2). */
function meetPool(player: PlayerState, type: PartnerType): PersonId[] {
  const pref = player.partnerPreference
  return PERSON_IDS.filter(
    (id) =>
      PEOPLE[id].type === type &&
      (pref === 'any' || PEOPLE[id].gender === (pref === 'men' ? 'man' : 'woman')) &&
      !player.pastPartners.includes(id),
  )
}

/**
 * The people a meeting offers: one per partner type that has anyone left, in type order. One roll in [0, 1)
 * picks all of them: each pick takes the roll's leading digit in base (pool size) and passes on the rest (rules §19.2).
 */
export function meetCandidates(state: GameState, roll: number): PersonId[] {
  const out: PersonId[] = []
  let r = roll
  for (const type of PARTNER_TYPE_IDS) {
    const pool = meetPool(state.player, type)
    if (pool.length === 0) continue
    const scaled = r * pool.length
    const i = Math.min(pool.length - 1, Math.floor(scaled))
    out.push(pool[i])
    r = scaled - i
  }
  return out
}

/** 3-year cash difference between the given flows and the same turn with no era at all. */
function eraImpactOf(state: GameState, plan: Plan, flows: ReturnType<typeof yearlyFlows>) {
  const base = yearlyFlows(state, plan, NO_ERA)
  const salary = (flows.salary - base.salary) * YEARS_PER_TURN
  const side = (flows.side - base.side) * YEARS_PER_TURN
  const pension = (flows.pension - base.pension) * YEARS_PER_TURN
  const living = (flows.living - base.living) * YEARS_PER_TURN
  return { salary, side, pension, living, total: salary + side + pension - living }
}

function openEraRecord(state: GameState, kind: EraRecord['kind'], id: TrendId | ShiftId): EraRecord | undefined {
  return state.eras.find((r) => r.kind === kind && r.id === id && r.endAge === null)
}

function startTrend(state: GameState, trendId: TrendId, age: number, news: NewsItem[]) {
  const turns = TRENDS[trendId].turns
  const existing = state.world.trends.find((t) => t.trendId === trendId)
  if (existing) {
    existing.turnsLeft = turns
  } else {
    state.world.trends.push({ trendId, turnsLeft: turns, startAge: age })
    state.eras.push({ kind: 'trend', id: trendId, startAge: age, endAge: null, stage: 1, jobIds: [], impact: 0 })
  }
  news.push({ kind: 'trend', trendId, text: `${TRENDS[trendId].name}が始まった` })
  state.lifeLog.push({ kind: 'world', age, text: `時代の流れ「${TRENDS[trendId].name}」が始まった` })
}

function startShift(state: GameState, shiftId: ShiftId, age: number, news: NewsItem[]) {
  if (state.world.shifts.some((s) => s.shiftId === shiftId)) return
  const def = SHIFTS[shiftId]
  state.world.shifts.push({
    shiftId,
    stage: 1,
    turnsToNext: def.stages.length > 1 ? def.stages[0].turns : null,
    startAge: age,
  })
  state.eras.push({ kind: 'shift', id: shiftId, startAge: age, endAge: null, stage: 1, jobIds: [], impact: 0 })
  news.push({ kind: 'shift', shiftId, text: `時代が変わる：${def.name}（${def.stages[0].name}）が始まった` })
  state.lifeLog.push({ kind: 'world', age, text: `時代の転換「${def.name}」が始まった` })
}

/**
 * Derives the player's clue from the world roll stored on the event and the player's current
 * network (rules §10.1). Records it on the player and returns the outcome index it points at.
 */
function giveClue(player: PlayerState, active: ActiveEvent, source: Clue['source']): number {
  const outcomes = EVENTS[active.eventId].outcomes
  const other = outcomes.findIndex((_, i) => i !== active.outcomeIndex)
  const outcomeIndex = active.clueRoll < clueAccuracy(player.network) || other < 0 ? active.outcomeIndex : other
  player.clues = player.clues.filter((c) => !(c.eventId === active.eventId && c.omenAge === active.omenAge))
  player.clues.push({ eventId: active.eventId, omenAge: active.omenAge, outcomeIndex, source })
  return outcomeIndex
}

/**
 * Draws at most one omen (rules §10). `forced` skips the probability roll (game start).
 * The world rolls do not depend on the player, so the player's network never shifts the world stream.
 */
function drawOmen(world: WorldState, player: PlayerState, rng: Rng, age: number, forced: boolean): NewsItem[] {
  if (world.activeEvents.length >= MAX_ACTIVE_EVENTS) return []
  if (!forced && rng.next() >= OMEN_PROBABILITY) return []

  const cooldownYears = OMEN_COOLDOWN_TURNS * YEARS_PER_TURN
  const candidates = EVENT_IDS.filter(
    (id) =>
      age + EVENTS[id].lead * YEARS_PER_TURN <= END_AGE &&
      !world.activeEvents.some((a) => a.eventId === id) &&
      !world.omenHistory.some((h) => h.eventId === id && age - h.age <= cooldownYears) &&
      // At most OMEN_MAX_PER_LIFE omens of the same event in one life (rules §10, R-1).
      world.omenHistory.filter((h) => h.eventId === id).length < OMEN_MAX_PER_LIFE &&
      // Once a shift has started, the event that triggers it is never drawn again (§9.2).
      !EVENTS[id].outcomes.some((o) => o.shift && world.shifts.some((s) => s.shiftId === o.shift)),
  )
  if (candidates.length === 0) return []

  const weights = NATIONS[world.nationId].eventWeight
  const eventId = rng.weighted(candidates.map((id) => [id, weights[id] ?? 1] as const))
  const def = EVENTS[eventId]
  // The outcome and the clue roll are decided now (rules §10, §10.1).
  const outcomeIndex = rng.weightedIndex(def.outcomes.map((o) => o.probability))
  const active: ActiveEvent = { eventId, omenAge: age, leadRemaining: def.lead, outcomeIndex, clueRoll: rng.next() }
  world.activeEvents.push(active)
  world.omenHistory.push({ eventId, age })
  // The new station's site is drawn with the omen, so the player can read it (rules §16.6): one more world draw.
  // Each land whose site event this is draws its site from its own vacant tiles (rules §21.3.1).
  for (const land of LAND_IDS) {
    if (LANDS[land].siteEvent !== eventId) continue
    const town = townOf(world, player, land)
    const vacant = town.layout.flatMap((d, i) => (d === 'vacant' ? [i] : []))
    const roll = rng.next()
    town.stationSite = vacant.length > 0 ? vacant[Math.floor(roll * vacant.length)] : null
  }
  const items: NewsItem[] = [{ kind: 'omen', eventId, text: def.omen }]
  if (def.lead === 1 && player.network >= RUMOR_MIN_NETWORK) {
    const clue = giveClue(player, active, 'rumor')
    items.push({ kind: 'rumor', eventId, text: def.outcomes[clue].clue, omenText: def.omen })
  }
  return items
}

function layoffDecision(lost: JobId, skills: Skills): PendingDecision {
  return {
    kind: 'layoff',
    jobId: lost,
    options: [
      { id: 'reemploy', available: true },
      { id: 'retrain', available: true },
      { id: 'independent', available: skills.tech >= INDEPENDENT_MIN_TECH },
    ],
  }
}

function checkMilestones(
  state: GameState,
  turn: { dividends: number; sideIncome: number; livingCost: number; beforeRetirement: boolean },
) {
  const p = state.player
  const income = annualIncome(state)
  const reached: [MilestoneId, boolean][] = [
    ['first_dividend', turn.dividends > 0],
    ['rank_1', p.peakRank >= 1],
    ['rank_2', p.peakRank >= 2],
    ['rank_3', p.peakRank >= 3],
    ['networth_10k', netWorth(state) >= 10000],
    ['networth_50k', netWorth(state) >= 50000],
    // FIRE counts only for turns that started before retirement (rules §12.3).
    ['fire', turn.beforeRetirement && turn.dividends + turn.sideIncome > turn.livingCost],
    ['waves_3', state.eventRecords.flatMap((r) => r.waves).filter((w) => waveKind(w) === 'caught').length >= 3],
    ['dual_expert', SKILL_IDS.filter((s) => p.skills[s] >= 7).length >= 2],
    [
      'comeback',
      p.preLayoffIncome !== null && p.jobId !== 'unemployed' && income.salary + income.side >= p.preLayoffIncome,
    ],
    ['home_owner', livingTile(p) !== null],
    ['shop_fame', p.shops.some((s) => s.reputation >= SHOPS[s.shopId].reputation.max)],
    ['partner', p.partner?.status === 'living'],
  ]
  for (const [id, ok] of reached) {
    if (ok && !state.milestones.some((m) => m.id === id)) state.milestones.push({ id, age: state.age })
  }
}

// ---------------------------------------------------------------------------
// rules §22: the life's dream
// ---------------------------------------------------------------------------

/**
 * The dreams offered at 20: the birth's own dream and two more drawn from `${personalSeed}:dream`, a stream of its
 * own, so neither the world nor the personal stream moves with it (rules §22.1).
 */
export function dreamOffers(personalSeed: string, originId: OriginId): DreamId[] {
  const rng = new Rng(hashSeed(`${personalSeed}:dream`))
  const offered: DreamId[] = [ORIGIN_DREAM[originId]]
  const rest = DREAM_IDS.filter((id) => id !== offered[0])
  while (offered.length < DREAM_OFFERS) offered.push(rest.splice(rng.int(rest.length), 1)[0])
  // The birth's dream is not always first: the order is drawn too, so the first offer is not a hint.
  return offered.map((id) => ({ id, key: rng.next() })).sort((a, b) => a.key - b.key).map((x) => x.id)
}

function newDream(personalSeed: string, originId: OriginId, chosen: DreamId | undefined): Dream {
  const offered = dreamOffers(personalSeed, originId)
  return { id: chosen !== undefined && offered.includes(chosen) ? chosen : offered[0], offered, gateAges: [], missedAge: null }
}

function waveCount(state: GameState, kind: WaveKind): number {
  return state.eventRecords.flatMap((r) => r.waves).filter((w) => waveKind(w) === kind).length
}

function dreamNeedMet(state: GameState, need: DreamNeed): boolean {
  const p = state.player
  const reached = (id: MilestoneId) => state.milestones.some((m) => m.id === id)
  switch (need.kind) {
    case 'shops':
      return p.shops.length >= need.count
    case 'shopFame':
      return reached('shop_fame') || p.shops.some((s) => s.reputation >= SHOPS[s.shopId].reputation.max - 1e-9)
    case 'tiles':
      return p.tiles.length >= need.count
    case 'townFigure':
      return reached('town_figure') || isTownFigure(state)
    case 'living':
      return p.partner?.status === 'living'
    case 'children':
      return p.children.length >= need.count
    case 'grandchildren':
      return p.grandchildren >= need.count
    case 'rank':
      return p.peakRank >= need.rank
    case 'wavesRead':
      return waveCount(state, 'caught') >= need.caught && waveCount(state, 'dodged') >= need.dodged
    case 'waveRate': {
      const all = state.eventRecords.flatMap((r) => r.waves).length
      return all >= need.waves && waveCount(state, 'caught') + waveCount(state, 'dodged') >= need.min * all - 1e-9
    }
    case 'netWorth':
      return netWorth(state) >= need.amount
    case 'wellFrom':
      return state.age >= need.age && p.pillars.health >= need.health && p.pillars.purpose >= need.purpose
  }
}

/**
 * Passes the dream's gates the state meets, in order, while the dream still runs (rules §22.2). Called after every
 * action and time advance. Mutates `state`.
 */
function checkDream(state: GameState, rivalLines?: string[]) {
  const dream = state.player.dream
  const def = DREAMS[dream.id]
  while (dream.missedAge === null && dream.gateAges.length < def.gates.length) {
    // Past the gate's last age it can no longer pass; the deadline check stops the dream (Codex D-01).
    if (state.age > DREAM_DEADLINES[dream.gateAges.length]) break
    const gate = def.gates[dream.gateAges.length]
    if (!dreamNeedMet(state, gate.need)) break
    const i = dream.gateAges.length
    dream.gateAges.push(state.age)
    state.lifeLog.push({ kind: 'self', age: state.age, text: `夢「${def.name}」の関門を越えた：${gate.text}` })
    rivalBeaten(state, i, rivalLines)
    if (dream.gateAges.length === def.gates.length) {
      state.lifeLog.push({ kind: 'self', age: state.age, text: `夢「${def.name}」をかなえた` })
    }
  }
}

/**
 * After a time advance: a gate still open past its last age, or open when the life ends, stops the dream there
 * (rules §22.2). Mutates `state`.
 */
function checkDreamDeadline(state: GameState) {
  const dream = state.player.dream
  const i = dream.gateAges.length
  if (dream.missedAge !== null || i >= DREAM_DEADLINES.length) return
  if (state.age > DREAM_DEADLINES[i] || state.finished) {
    dream.missedAge = state.age
    const def = DREAMS[dream.id]
    state.lifeLog.push({
      kind: 'self',
      age: state.age,
      text: `夢「${def.name}」は${DREAM_DEADLINES[i]}歳までに「${def.gates[i].text}」に届かなかった`,
    })
  }
}

export type DreamGateState = 'passed' | 'current' | 'missed' | 'ahead'

/** The dream's gates for the screen: what each asks, its last age, and where the life stands (rules §22.3). */
export function dreamGates(state: GameState): { text: string; deadline: number; state: DreamGateState; age: number | null }[] {
  const dream = state.player.dream
  return DREAMS[dream.id].gates.map((gate, i) => {
    const passed = i < dream.gateAges.length
    const atGate = i === dream.gateAges.length
    const gateState: DreamGateState = passed ? 'passed' : atGate ? (dream.missedAge === null ? 'current' : 'missed') : 'ahead'
    return {
      text: gate.text,
      deadline: DREAM_DEADLINES[i],
      state: gateState,
      age: passed ? dream.gateAges[i] : atGate && dream.missedAge !== null ? dream.missedAge : null,
    }
  })
}

// ---------------------------------------------------------------------------
// rules §23: マコト, the same-year rival
// ---------------------------------------------------------------------------

/**
 * The rival's plan, drawn from `${worldSeed}:rival`, a stream of its own (rules §23.1): per gate, whether the rival
 * stops there and the age to pass it, always both, so the draws never depend on an earlier stop.
 */
function newDreamRival(worldSeed: string): DreamRival {
  const rng = new Rng(hashSeed(`${worldSeed}:rival`))
  let stopped = false
  const plan = RIVAL_GATE_AGES.map((ages, i) => {
    const stop = rng.next() < RIVAL_STOP_CHANCE[i]
    const age = ages[rng.int(ages.length)]
    stopped ||= stop
    return stopped ? null : age
  })
  return { plan, gateAges: [], missedAge: null, first: [null, null, null] }
}

/** The player passed gate `i`: theirs if the rival has not; a rival who planned it slips 3 years (rules §23.3). */
function rivalBeaten(state: GameState, i: number, reportLines?: string[]) {
  const rival = state.dreamRival
  if (rival.first[i] !== null) return
  rival.first[i] = 'me'
  const planned = rival.plan[i]
  if (rival.missedAge !== null || planned === null) return
  const slipped = planned + RIVAL_SETBACK_YEARS
  // Past the deadline the rival can reach neither this gate nor the ones after it (Codex R-05).
  if (slipped <= DREAM_DEADLINES[i]) rival.plan[i] = slipped
  else rival.plan.fill(null, i)
  const text = `先を越された${DREAM_RIVAL_NAME}は、出直すことにした`
  state.lifeLog.push({ kind: 'self', age: state.age, text })
  // In a time advance the line goes in that report too; after an action, the earlier report stays as it was (Codex R-02).
  reportLines?.push(text)
}

/**
 * After a time advance and the player's own checks: the rival passes the gates whose planned age has come, stops at a
 * deadline passed without a plan, or is near the next gate (rules §23.2). Returns the lines logged. Mutates `state`.
 */
function checkRival(state: GameState): string[] {
  const rival = state.dreamRival
  const gates = DREAMS[state.player.dream.id].gates
  const lines: string[] = []
  const log = (text: string) => {
    state.lifeLog.push({ kind: 'self', age: state.age, text })
    lines.push(text)
  }
  while (rival.missedAge === null && rival.gateAges.length < gates.length) {
    const i = rival.gateAges.length
    const planned = rival.plan[i]
    if (planned === null || planned > state.age) break
    rival.gateAges.push(state.age)
    if (rival.first[i] === null) rival.first[i] = 'rival'
    log(`${DREAM_RIVAL_NAME}が「${gates[i].text}」に届いた`)
  }
  const i = rival.gateAges.length
  if (rival.missedAge !== null || i >= gates.length) return lines
  if (state.age > DREAM_DEADLINES[i] || state.finished) {
    rival.missedAge = state.age
    log(`${DREAM_RIVAL_NAME}の夢は「${gates[i].text}」の手前で止まった`)
  } else if (rivalNear(state) === i) {
    log(`${DREAM_RIVAL_NAME}が「${gates[i].text}」に近いらしい`)
  }
  return lines
}

/** The gate the rival is due to pass at the next time advance, or null: the only look ahead shown (rules §23.2). */
export function rivalNear(state: GameState): number | null {
  const rival = state.dreamRival
  const i = rival.gateAges.length
  if (state.finished || rival.missedAge !== null || i >= rival.plan.length) return null
  return rival.plan[i] === state.age + YEARS_PER_TURN ? i : null
}

/** Gates won and lost against the rival (rules §23.3). */
export function rivalScore(state: GameState): { won: number; lost: number } {
  const first = state.dreamRival.first
  return { won: first.filter((f) => f === 'me').length, lost: first.filter((f) => f === 'rival').length }
}

/**
 * Milestones of a life choice, recorded at the age it was made (a home bought, living together), so they
 * match the life log rather than waiting for the next time advance (f1 C-6). Mutates `state`.
 */
function checkLifeMilestones(state: GameState, withDream = true) {
  const p = state.player
  const reached: [MilestoneId, boolean][] = [
    ['home_owner', livingTile(p) !== null],
    ['partner', p.partner?.status === 'living'],
    ['town_figure', isTownFigure(state)],
    ['whole_town', p.tiles.length === state.world.town.layout.length],
  ]
  for (const [id, ok] of reached) {
    if (ok && !state.milestones.some((m) => m.id === id)) {
      state.milestones.push({ id, age: state.age })
      if (id === 'town_figure') state.lifeLog.push({ kind: 'self', age: state.age, text: TOWN_FACE_LINE })
      if (id === 'whole_town') state.lifeLog.push({ kind: 'self', age: state.age, text: ALL_TILES_LINE })
    }
  }
  if (withDream) checkDream(state)
}

/** Industries whose event modifier reaches the wave threshold, with holdings at resolution (rules §12.2). */
function wavesOf(mods: Partial<Record<IndustryId, number>>, holdings: Holdings): Wave[] {
  return INDUSTRY_IDS.filter((id) => Math.abs(mods[id] ?? 0) >= WAVE_THRESHOLD - 1e-9).map((id) => ({
    industryId: id,
    modifier: mods[id]!,
    held: holdings[id],
  }))
}

function toneOf(mods: Partial<Record<IndustryId, number>>): 'up' | 'down' | 'mixed' {
  const values = Object.values(mods)
  if (values.every((v) => v >= 0)) return 'up'
  if (values.every((v) => v <= 0)) return 'down'
  return 'mixed'
}

/** "（このとき保有：テクノロジー 12株）" for the industries an outcome touched, if any were held. */
function exposureText(state: GameState, mods: Partial<Record<IndustryId, number>>): string {
  const held = (Object.keys(mods) as IndustryId[])
    .filter((id) => state.player.holdings[id] > 0)
    .map((id) => `${INDUSTRIES[id].name} ${state.player.holdings[id]}株`)
  return held.length > 0 ? `（このとき保有：${held.join('、')}）` : ''
}

function record(state: GameState): TurnRecord {
  return {
    age: state.age,
    cash: state.player.cash,
    stockValue: stockValue(state),
    netWorth: netWorth(state),
    economy: state.world.economy,
    salary: isRetired(state.age) ? 0 : salaryAt(state, state.player.jobId, state.player.rank),
    rank: state.player.rank,
    jobId: state.player.jobId,
  }
}

function clamp(v: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, v))
}
