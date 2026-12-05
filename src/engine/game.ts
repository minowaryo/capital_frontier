// Pure game engine for Prototype 0.01. See docs/rules.md for every rule referenced here.
import {
  CLUE_ACCURACY,
  DEBT_INTEREST_RATE,
  ECONOMY,
  ECONOMY_ORDER,
  END_AGE,
  EVENT_IDS,
  EVENTS,
  INDUSTRIES,
  INDUSTRY_IDS,
  INITIAL_SKILL_POINTS,
  JOBS,
  LIVING_COST_PER_YEAR,
  MAX_ACTIVE_EVENTS,
  NATION_IDS,
  NATIONS,
  OMEN_COOLDOWN_TURNS,
  OMEN_PROBABILITY,
  ORIGIN_IDS,
  ORIGINS,
  PENSION_PER_YEAR,
  PRICE_CHANGE_MAX,
  PRICE_CHANGE_MIN,
  RETIREMENT_AGE,
  SKILL_IDS,
  SKILL_MAX,
  SKILLS,
  START_AGE,
  TRAINING_COST_PER_LEVEL,
  WAVE_THRESHOLD,
  YEARS_PER_TURN,
} from '../data/rules.ts'
import { hashSeed, Rng } from './rng.ts'
import type {
  Action,
  ActionError,
  ActiveEvent,
  ActionResult,
  ErrorCode,
  EventId,
  GameState,
  Holdings,
  IndustryId,
  JobId,
  NewsItem,
  PriceChange,
  Prices,
  SkillId,
  Skills,
  TurnRecord,
  Wave,
  WorldState,
} from './types.ts'

// ---------------------------------------------------------------------------
// Queries (shared with the UI)
// ---------------------------------------------------------------------------

export function stockValue(state: GameState): number {
  return INDUSTRY_IDS.reduce(
    (sum, id) => sum + state.player.holdings[id] * state.world.prices[id],
    0,
  )
}

export function netWorth(state: GameState): number {
  return state.player.cash + stockValue(state)
}

export function isRetired(age: number): boolean {
  return age >= RETIREMENT_AGE
}

export function meetsJobRequirement(jobId: JobId, skills: Skills): boolean {
  const req = JOBS[jobId].requirement
  return req === null || skills[req.skill] >= req.minLevel
}

/** Annual salary for a job in the current nation (rules §5, §3.1). */
export function annualSalary(state: GameState, jobId: JobId, skills: Skills = state.player.skills): number {
  const mult = NATIONS[state.world.nationId].salaryMultiplier[jobId] ?? 1
  return Math.floor(JOBS[jobId].annualSalary(skills) * mult)
}

export function annualLivingCost(state: GameState): number {
  return Math.floor(LIVING_COST_PER_YEAR * NATIONS[state.world.nationId].livingCostMultiplier)
}

/** Cost of the next training of a skill: grows with the current level (rules §4). */
export function trainingCost(skills: Skills, skillId: SkillId): number {
  return TRAINING_COST_PER_LEVEL * Math.max(1, skills[skillId])
}

export function maxAffordable(state: GameState, industryId: IndustryId): number {
  if (state.player.cash <= 0) return 0
  return Math.floor(state.player.cash / state.world.prices[industryId])
}

/** Effective base growth / volatility after nation modifiers. */
export function industryParams(nationId: GameState['world']['nationId'], id: IndustryId) {
  const nation = NATIONS[nationId]
  const def = INDUSTRIES[id]
  return {
    baseGrowth: def.baseGrowth + (nation.baseGrowthBonus[id] ?? 0),
    volatility: def.volatility + (nation.volatilityBonus[id] ?? 0),
    dividendYield: def.dividendYield,
  }
}

// ---------------------------------------------------------------------------
// Game creation
// ---------------------------------------------------------------------------

/**
 * Creates a new life. The world stream (nation, economy, events, prices) comes from `seed`;
 * the personal stream (birth, abilities) from `personalSeed`, which defaults to `seed` (rules §10).
 */
export function createGame(seed: string, personalSeed: string = seed): GameState {
  const worldRng = new Rng(hashSeed(`${seed}:world`))
  const personalRng = new Rng(hashSeed(`${personalSeed}:personal`))

  const nationId = NATION_IDS[worldRng.int(NATION_IDS.length)]
  const originId = ORIGIN_IDS[personalRng.int(ORIGIN_IDS.length)]
  const origin = ORIGINS[originId]

  const skills = allocateSkills(personalRng)
  skills[origin.skillBonus] = Math.min(SKILL_MAX, skills[origin.skillBonus] + origin.skillBonusAmount)

  const prices = Object.fromEntries(
    INDUSTRY_IDS.map((id) => [id, INDUSTRIES[id].initialPrice]),
  ) as Prices

  const world: WorldState = {
    nationId,
    economy: 'normal',
    prices,
    activeEvents: [],
    omenHistory: [],
  }

  const state: GameState = {
    schemaVersion: 1,
    rulesVersion: '0.01',
    seed,
    personalSeed,
    worldRng: 0,
    personalRng: 0,
    age: START_AGE,
    finished: false,
    world,
    player: {
      originId,
      cash: origin.initialCash,
      skills,
      jobId: 'clerk',
      holdings: { tech: 0, energy: 0, construction: 0, consumer: 0 },
      pendingTraining: null,
      changedJobThisTurn: false,
    },
    news: [],
    lastReport: null,
    history: [],
    lifeLog: [],
    eventRecords: [],
  }

  // The first turn always has one omen to read (rules §10).
  const omen = drawOmen(world, worldRng, START_AGE, true)
  if (omen) state.news.push(omen)

  state.worldRng = worldRng.state
  state.personalRng = personalRng.state
  state.history.push(record(state))
  state.lifeLog.push({
    age: START_AGE,
    text: `${NATIONS[nationId].name}の${origin.name}に生まれ、事務職として社会に出た`,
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

const isIndustry = (id: string): id is IndustryId => Object.hasOwn(INDUSTRIES, id)
const isSkill = (id: string): id is SkillId => Object.hasOwn(SKILLS, id)
const isJob = (id: string): id is JobId => Object.hasOwn(JOBS, id)
const isValidQuantity = (q: number) => Number.isInteger(q) && q > 0

export function applyAction(state: GameState, action: Action): ActionResult {
  if (state.finished) return fail('GAME_FINISHED', 'この人生はすでに終わっています')

  switch (action.type) {
    case 'BUY_STOCK':
      return buyStock(state, action.industryId, action.quantity)
    case 'SELL_STOCK':
      return sellStock(state, action.industryId, action.quantity)
    case 'TRAIN_SKILL':
      return trainSkill(state, action.skillId)
    case 'CHANGE_JOB':
      return changeJob(state, action.jobId)
    case 'ADVANCE_TIME':
      return { ok: true, state: advanceTime(state) }
  }
}

function buyStock(state: GameState, industryId: string, quantity: number): ActionResult {
  if (!isIndustry(industryId)) return fail('UNKNOWN_INDUSTRY', '存在しない業種です')
  if (!isValidQuantity(quantity)) return fail('INVALID_QUANTITY', '数量は1以上の整数で指定してください')
  const cost = state.world.prices[industryId] * quantity
  if (cost > state.player.cash) return fail('INSUFFICIENT_CASH', `現金が足りません（必要 ${cost}）`)
  const next = structuredClone(state)
  next.player.cash -= cost
  next.player.holdings[industryId] += quantity
  return { ok: true, state: next }
}

function sellStock(state: GameState, industryId: string, quantity: number): ActionResult {
  if (!isIndustry(industryId)) return fail('UNKNOWN_INDUSTRY', '存在しない業種です')
  if (!isValidQuantity(quantity)) return fail('INVALID_QUANTITY', '数量は1以上の整数で指定してください')
  if (quantity > state.player.holdings[industryId]) {
    return fail('INSUFFICIENT_HOLDINGS', '保有数を超えて売却できません')
  }
  const next = structuredClone(state)
  next.player.cash += state.world.prices[industryId] * quantity
  next.player.holdings[industryId] -= quantity
  return { ok: true, state: next }
}

function trainSkill(state: GameState, skillId: string): ActionResult {
  if (!isSkill(skillId)) return fail('UNKNOWN_SKILL', '存在しない能力です')
  if (state.player.pendingTraining !== null) return fail('ALREADY_TRAINED', '学習は1ターンに1回までです')
  if (state.player.skills[skillId] >= SKILL_MAX) return fail('SKILL_MAXED', 'この能力はすでに上限です')
  const cost = trainingCost(state.player.skills, skillId)
  if (state.player.cash < cost) {
    return fail('INSUFFICIENT_CASH', `${SKILLS[skillId].name}の学習には ${cost} 必要です`)
  }
  const next = structuredClone(state)
  next.player.cash -= cost
  next.player.pendingTraining = skillId
  return { ok: true, state: next }
}

function changeJob(state: GameState, jobId: string): ActionResult {
  if (!isJob(jobId)) return fail('UNKNOWN_JOB', '存在しない職業です')
  if (isRetired(state.age)) return fail('RETIRED', '65歳以上は退職しているため転職できません')
  if (state.player.changedJobThisTurn) return fail('ALREADY_CHANGED_JOB', '転職は1ターンに1回までです')
  if (state.player.jobId === jobId) return fail('SAME_JOB', 'すでにその職業に就いています')
  if (!meetsJobRequirement(jobId, state.player.skills)) {
    const req = JOBS[jobId].requirement!
    return fail(
      'JOB_REQUIREMENT_NOT_MET',
      `${JOBS[jobId].name}には${SKILLS[req.skill].name} ${req.minLevel} 以上が必要です`,
    )
  }
  const next = structuredClone(state)
  next.player.jobId = jobId
  next.player.changedJobThisTurn = true
  next.lifeLog.push({ age: state.age, text: `${JOBS[state.player.jobId].name}から${JOBS[jobId].name}に転職` })
  return { ok: true, state: next }
}

// ---------------------------------------------------------------------------
// Time advancement (rules §8, fixed order)
// ---------------------------------------------------------------------------

function advanceTime(state: GameState): GameState {
  const next = structuredClone(state)
  const { player, world } = next
  const rng = new Rng(next.worldRng)
  const fromAge = next.age
  const netWorthBefore = netWorth(state)
  const economyBefore = world.economy

  // 1. Confirm reserved actions (training is applied in step 4).
  const trainedSkill = player.pendingTraining

  // 2. Income: salary or pension (3 years) + dividends on pre-update prices.
  const retired = isRetired(fromAge)
  const salary = retired ? 0 : annualSalary(next, player.jobId) * YEARS_PER_TURN
  const pension = retired ? PENSION_PER_YEAR * YEARS_PER_TURN : 0
  let dividends = 0
  for (const id of INDUSTRY_IDS) {
    dividends += Math.floor(player.holdings[id] * world.prices[id] * INDUSTRIES[id].dividendYield)
  }
  player.cash += salary + pension + dividends

  // 3. Costs: living cost, then interest on a negative balance.
  const livingCost = annualLivingCost(next) * YEARS_PER_TURN
  player.cash -= livingCost
  const interest = player.cash < 0 ? Math.floor(-player.cash * DEBT_INTEREST_RATE) : 0
  player.cash -= interest

  // 4. Skill growth from reserved training.
  if (trainedSkill) {
    player.skills[trainedSkill] = Math.min(SKILL_MAX, player.skills[trainedSkill] + 1)
    next.lifeLog.push({
      age: fromAge,
      text: `${SKILLS[trainedSkill].name}を学び、${player.skills[trainedSkill]} になった`,
    })
  }

  // 5. Economy transition.
  world.economy = rng.weighted(ECONOMY_ORDER.map((e) => [e, ECONOMY[economyBefore].next[e]] as const))

  // 6. Event resolution: decrement leads, resolve those reaching 0.
  const news: NewsItem[] = []
  const eventMods: Record<IndustryId, number> = { tech: 0, energy: 0, construction: 0, consumer: 0 }
  const stillActive: ActiveEvent[] = []
  for (const active of world.activeEvents) {
    const def = EVENTS[active.eventId]
    const remaining = active.leadRemaining - 1
    if (remaining > 0) {
      // Follow-up: hints at the true outcome with probability CLUE_ACCURACY, otherwise at another one.
      const others = def.outcomes.map((_, i) => i).filter((i) => i !== active.outcomeIndex)
      const clueIndex =
        rng.next() < CLUE_ACCURACY || others.length === 0 ? active.outcomeIndex : others[rng.int(others.length)]
      stillActive.push({ ...active, leadRemaining: remaining, clueIndex })
      news.push({
        kind: 'followup',
        eventId: active.eventId,
        text: def.outcomes[clueIndex].clue,
        omenText: def.omen,
      })
      continue
    }
    const outcome = def.outcomes[active.outcomeIndex]
    for (const [id, mod] of Object.entries(outcome.modifiers) as [IndustryId, number][]) {
      eventMods[id] += mod
    }
    if (outcome.forceRecession) world.economy = 'recession'
    const yearsAgo = fromAge + YEARS_PER_TURN - active.omenAge
    next.eventRecords.push({
      eventId: active.eventId,
      omenText: def.omen,
      outcomeText: outcome.text,
      omenAge: active.omenAge,
      resolvedAge: fromAge + YEARS_PER_TURN,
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
    next.lifeLog.push({
      age: fromAge + YEARS_PER_TURN,
      text: `${yearsAgo}年前の「${def.omen}」→ ${outcome.text}${exposureText(state, outcome.modifiers)}`,
    })
  }
  world.activeEvents = stillActive

  // 7. Price update (rules §7.2).
  const priceChanges = {} as Record<IndustryId, PriceChange>
  let holdingsPnl = 0
  for (const id of INDUSTRY_IDS) {
    const params = industryParams(world.nationId, id)
    const noise = rng.range(-params.volatility, params.volatility)
    const rate = clamp(
      params.baseGrowth + ECONOMY[world.economy].modifier + eventMods[id] + noise,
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

  // 8. Next omen (only while fewer than MAX_ACTIVE_EVENTS are running, never on the final turn).
  // The omen's age is the age at which the player first sees it (after step 9).
  const toAge = fromAge + YEARS_PER_TURN
  if (toAge < END_AGE) {
    const omen = drawOmen(world, rng, toAge, false)
    if (omen) news.push(omen)
  }

  // 9. Age and per-turn counters.
  next.age = fromAge + YEARS_PER_TURN
  player.pendingTraining = null
  player.changedJobThisTurn = false
  if (!isRetired(fromAge) && isRetired(next.age)) {
    next.lifeLog.push({ age: next.age, text: `${JOBS[player.jobId].name}を定年退職し、年金生活に入った` })
  }

  // 10. End check.
  if (next.age >= END_AGE) {
    next.finished = true
    for (const active of world.activeEvents) {
      next.lifeLog.push({ age: next.age, text: `「${EVENTS[active.eventId].omen}」の結末を見ないまま人生を終えた` })
    }
    next.lifeLog.push({ age: next.age, text: '80歳で人生の幕を閉じた' })
  }

  next.worldRng = rng.state
  next.news = news
  next.history.push(record(next))
  next.lastReport = {
    fromAge,
    toAge: next.age,
    salary,
    pension,
    dividends,
    livingCost,
    interest,
    trainedSkill,
    economyBefore,
    economyAfter: world.economy,
    priceChanges,
    holdingsPnl,
    netWorthBefore,
    netWorthAfter: netWorth(next),
  }
  return next
}

/**
 * Draws at most one omen (rules §10). `forced` skips the probability roll (game start).
 * Mutates `world` by adding the active event and its history entry.
 */
function drawOmen(world: WorldState, rng: Rng, age: number, forced: boolean): NewsItem | null {
  if (world.activeEvents.length >= MAX_ACTIVE_EVENTS) return null
  if (!forced && rng.next() >= OMEN_PROBABILITY) return null

  const cooldownYears = OMEN_COOLDOWN_TURNS * YEARS_PER_TURN
  const candidates = EVENT_IDS.filter(
    (id) =>
      !world.activeEvents.some((a) => a.eventId === id) &&
      !world.omenHistory.some((h) => h.eventId === id && age - h.age <= cooldownYears),
  )
  if (candidates.length === 0) return null

  const weights = NATIONS[world.nationId].eventWeight
  const eventId = rng.weighted(candidates.map((id) => [id, weights[id] ?? 1] as const))
  const def = EVENTS[eventId]
  // The outcome is decided now so that follow-ups can hint at it (rules §10).
  const outcomeIndex = rng.weightedIndex(def.outcomes.map((o) => o.probability))
  world.activeEvents.push({ eventId, omenAge: age, leadRemaining: def.lead, outcomeIndex, clueIndex: null })
  world.omenHistory.push({ eventId, age })
  return { kind: 'omen', eventId, text: def.omen }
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

/** " (保有: テクノロジー 12株)" for the industries an outcome touched, if any were held. */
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
  }
}

function clamp(v: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, v))
}

/** Lookup used by the UI to show which omens are pending and when they resolve. */
export function pendingEvents(
  state: GameState,
): { eventId: EventId; omen: string; yearsLeft: number; clue: string | null }[] {
  return state.world.activeEvents.map((a) => ({
    eventId: a.eventId,
    omen: EVENTS[a.eventId].omen,
    yearsLeft: a.leadRemaining * YEARS_PER_TURN,
    // Only the follow-up text the player has already seen; never the hidden outcome.
    clue: a.clueIndex === null ? null : EVENTS[a.eventId].outcomes[a.clueIndex].clue,
  }))
}
