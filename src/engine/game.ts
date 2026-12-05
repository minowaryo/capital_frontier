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
import { hashSeed, Rng } from './rng.ts'
import type {
  Action,
  ActionError,
  ActionResult,
  ActiveEvent,
  ActiveTrend,
  Clue,
  CompanyJobId,
  EraRecord,
  ErrorCode,
  EventId,
  GameState,
  Holdings,
  IndustryId,
  JobId,
  MilestoneId,
  NewsItem,
  PendingDecision,
  Plan,
  PlayerState,
  PriceChange,
  Prices,
  ShiftId,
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

export function netWorth(state: GameState): number {
  return state.player.cash + stockValue(state)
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
  return JOBS[jobId].annualSalary(skills) * nation * (fx.salaryMultiplier[jobId] ?? 1) * RANKS[rank].salaryMultiplier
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
  const independent = p.jobId === 'independent'
  const salary = retired ? 0 : floorAmount((rawSalary(state, p.jobId, p.rank, p.skills, fx) * plan.work) / FULL_TIME_HOURS)
  const sideHours = plan.side + (independent && !retired ? plan.work : 0)
  const side =
    p.skills.tech < SIDE_MIN_TECH
      ? 0
      : floorAmount(
          sideHours *
            (SIDE_PER_HOUR_BASE + SIDE_PER_HOUR_PER_TECH * p.skills.tech) *
            fx.sideMultiplier *
            (independent && !retired ? INDEPENDENT_SIDE_MULTIPLIER : 1),
        )
  const pension = retired ? floorAmount(PENSION_PER_YEAR * fx.pensionMultiplier) : 0
  const living = floorAmount(LIVING_COST_PER_YEAR * NATIONS[state.world.nationId].livingCostMultiplier * fx.livingCostMultiplier)
  return { salary, side, pension, living }
}

/** Annual income for a plan: salary or pension, plus side business (independent work counts as side). */
export function annualIncome(state: GameState, plan: Plan = state.player.plan) {
  const f = yearlyFlows(state, plan, eraEffects(state))
  return { salary: f.salary, pension: f.pension, side: f.side }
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

/** Largest quantity whose price plus fee fits in the cash on hand. */
export function maxAffordable(state: GameState, industryId: IndustryId): number {
  if (state.player.cash <= 0) return 0
  const price = state.world.prices[industryId]
  let q = Math.floor(state.player.cash / (price * (1 + tradeFeeRate(state))))
  while (q > 0 && price * q + tradeFee(state, industryId, q) > state.player.cash) q--
  return q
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
  }
}

// ---------------------------------------------------------------------------
// Game creation
// ---------------------------------------------------------------------------

/**
 * Creates a new life. The world stream (nation, economy, events, eras, prices) comes from `seed`;
 * the personal stream (birth, abilities, layoffs, offers) from `personalSeed` (rules §10).
 */
export function createGame(seed: string, personalSeed: string = seed): GameState {
  const worldRng = new Rng(hashSeed(`${seed}:world`))
  const personalRng = new Rng(hashSeed(`${personalSeed}:personal`))

  const nationId = NATION_IDS[worldRng.int(NATION_IDS.length)]
  const originId = ORIGIN_IDS[personalRng.int(ORIGIN_IDS.length)]
  const origin = ORIGINS[originId]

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
    },
    news: [],
    lastReport: null,
    history: [],
    lifeLog: [],
    eventRecords: [],
    eras: [],
    milestones: [],
  }

  // The first turn always has one omen to read (rules §10).
  state.news.push(...drawOmen(world, state.player, worldRng, START_AGE, true))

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
const isSelectableJob = (id: string): id is CompanyJobId => (JOB_IDS as readonly string[]).includes(id)
const isValidQuantity = (q: number) => Number.isInteger(q) && q > 0
const isHours = (h: number) => Number.isInteger(h) && h >= 0
const num = (n: number) => n.toLocaleString('ja-JP')

export function applyAction(state: GameState, action: Action): ActionResult {
  if (state.finished) return fail('GAME_FINISHED', 'この人生はすでに終わっています')

  switch (action.type) {
    case 'BUY_STOCK':
      return buyStock(state, action.industryId, action.quantity)
    case 'SELL_STOCK':
      return sellStock(state, action.industryId, action.quantity)
    case 'SET_PLAN':
      return setPlan(state, action.plan)
    case 'CHANGE_JOB':
      return changeJob(state, action.jobId)
    case 'RESOLVE_DECISION':
      return resolveDecision(state, action.optionId, action.jobId)
    case 'TRAIN_SKILL':
      return fail('DEPRECATED', '学習は「時間の配分」で行います')
    case 'ADVANCE_TIME':
      if (state.player.decision) return fail('DECISION_PENDING', '先に人生の選択をしてください')
      return { ok: true, state: advanceTime(state) }
  }
}

function buyStock(state: GameState, industryId: string, quantity: number): ActionResult {
  if (!isIndustry(industryId)) return fail('UNKNOWN_INDUSTRY', '存在しない業種です')
  if (!isValidQuantity(quantity)) return fail('INVALID_QUANTITY', '数量は1以上の整数で指定してください')
  const cost = state.world.prices[industryId] * quantity + tradeFee(state, industryId, quantity)
  if (cost > state.player.cash) {
    return fail('INSUFFICIENT_CASH', `現金が足りません（あと${num(cost - Math.max(0, state.player.cash))}万Cr）`)
  }
  const next = structuredClone(state)
  next.player.cash -= cost
  next.player.holdings[industryId] += quantity
  return { ok: true, state: next }
}

function sellStock(state: GameState, industryId: string, quantity: number): ActionResult {
  if (!isIndustry(industryId)) return fail('UNKNOWN_INDUSTRY', '存在しない業種です')
  if (!isValidQuantity(quantity)) return fail('INVALID_QUANTITY', '数量は1以上の整数で指定してください')
  if (quantity > state.player.holdings[industryId]) {
    return fail('INSUFFICIENT_HOLDINGS', `保有は${num(state.player.holdings[industryId])}株です`)
  }
  const next = structuredClone(state)
  next.player.cash += state.world.prices[industryId] * quantity - tradeFee(state, industryId, quantity)
  next.player.holdings[industryId] -= quantity
  return { ok: true, state: next }
}

function setPlan(
  state: GameState,
  plan: { work: number; study: number; network: number; side: number; studyFocus: string },
): ActionResult {
  const hours = [plan.work, plan.study, plan.network, plan.side]
  if (!hours.every(isHours)) return fail('INVALID_PLAN', '時間は0以上の整数で配分してください')
  const total = hours.reduce((a, b) => a + b, 0)
  if (total !== TIME_PER_TURN) return fail('INVALID_PLAN', `時間の合計を${TIME_PER_TURN}にしてください（今は${total}）`)
  if (!isSkill(plan.studyFocus)) return fail('UNKNOWN_SKILL', '存在しない能力です')
  if (plan.side > 0 && state.player.skills.tech < SIDE_MIN_TECH) {
    return fail('SIDE_LOCKED', `副業には技術${SIDE_MIN_TECH}以上が必要です`)
  }
  const next = structuredClone(state)
  next.player.plan = { work: plan.work, study: plan.study, network: plan.network, side: plan.side, studyFocus: plan.studyFocus }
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
  next.lifeLog.push({ age: state.age, text: `${JOBS[state.player.jobId].name}から${JOBS[jobId].name}に転職` })
  // Changing jobs drops one rank and resets the career hours (rules §5.2).
  next.player.jobId = jobId
  next.player.rank = Math.max(0, state.player.rank - 1)
  next.player.careerPoints = 0
  next.player.changedJobThisTurn = true
  return { ok: true, state: next }
}

function resolveDecision(state: GameState, optionId: string, jobId: string | undefined): ActionResult {
  const decision = state.player.decision
  if (!decision) return fail('NO_DECISION', '選ぶべきことはありません')
  const matches = decision.options.filter((o) => o.id === optionId)
  if (matches.length === 0) return fail('UNKNOWN_OPTION', '存在しない選択肢です')
  const option = jobId === undefined ? (matches.length === 1 ? matches[0] : null) : matches.find((o) => o.jobId === jobId)
  if (!option) return fail('UNKNOWN_OPTION', jobId === undefined ? '移る職を選んでください' : 'その職は選べません')
  if (!option.available) return fail('OPTION_UNAVAILABLE', 'その選択肢は条件を満たしていません')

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
      next.lifeLog.push({ age, text: '事務職として再就職した' })
      break
    case 'layoff:retrain':
      // Unemployed until the next time advance ends, then clerk (rules §10.3).
      setJob('unemployed', 0, 0)
      p.retraining = true
      next.lifeLog.push({ age, text: '仕事を離れて学び直すことにした' })
      break
    case 'layoff:independent':
      setJob('independent', 0, 0)
      next.lifeLog.push({ age, text: '副業を本業にして独立した' })
      break
    case 'offer:accept':
      // Keeps the rank; career hours set to that rank's threshold (rules §10.3).
      next.lifeLog.push({ age, text: `誘いを受け、${JOBS[p.jobId].name}から${JOBS[option.jobId!].name}に移った` })
      setJob(option.jobId!, p.rank, RANKS[p.rank].careerPoints)
      break
    case 'offer:decline':
      next.lifeLog.push({ age, text: '引き抜きの誘いを断った' })
      break
  }
  // Resolving a layoff or accepting an offer is this turn's job change (closes the reemploy-then-switch-back loophole).
  if (optionId !== 'decline') p.changedJobThisTurn = true
  p.decision = null
  return { ok: true, state: next }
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
  const economyBefore = world.economy
  const networkBefore = player.network
  const news: NewsItem[] = []

  // 1. Confirm the plan for these 3 years.
  const plan = player.plan
  const retired = isRetired(fromAge)

  // 2-3. Income and costs under the eras in effect at the start of the turn.
  const fx = eraEffects(state)
  const flows = yearlyFlows(state, plan, fx)
  const salary = flows.salary * YEARS_PER_TURN
  const pension = flows.pension * YEARS_PER_TURN
  const sideIncome = flows.side * YEARS_PER_TURN
  let dividends = 0
  for (const id of INDUSTRY_IDS) {
    dividends += floorAmount(player.holdings[id] * world.prices[id] * INDUSTRIES[id].dividendYield)
  }
  player.cash += salary + pension + sideIncome + dividends
  const livingCost = flows.living * YEARS_PER_TURN
  player.cash -= livingCost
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
  const skillUps: SkillId[] = []
  const focus = plan.studyFocus
  player.studyXp[focus] += plan.study * (player.retraining ? 2 : 1)
  while (player.skills[focus] < SKILL_MAX && player.studyXp[focus] >= studyXpNeeded(player.skills[focus])) {
    player.studyXp[focus] -= studyXpNeeded(player.skills[focus])
    player.skills[focus] += 1
    skillUps.push(focus)
  }
  if (player.skills[focus] >= SKILL_MAX) player.studyXp[focus] = 0
  if (skillUps.length > 0) {
    next.lifeLog.push({ age: fromAge, text: `${SKILLS[focus].name}を学び、${player.skills[focus]} になった` })
  }
  player.network = Math.min(
    NETWORK_MAX,
    floorAmount(player.network * (1 - NETWORK_DECAY)) + networkGain(player.skills, plan.network),
  )
  let promotedTo: number | null = null
  if (!retired && isCompanyJob(player.jobId)) {
    player.careerPoints += plan.work
    const r = RANKS[player.rank + 1]
    if (r && player.careerPoints >= r.careerPoints && player.skills.social >= r.minSocial) {
      player.rank += 1
      promotedTo = player.rank
      if (player.rank > player.peakRank) {
        player.peakRank = player.rank
        player.peakRankJobId = player.jobId
      }
      next.lifeLog.push({ age: toAge, text: `${JOBS[player.jobId].name}で${r.name}に昇進した` })
    }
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
      next.lifeLog.push({ age: toAge, text: `${def.name}が「${stage.name}」の段階に入った` })
      const rec = openEraRecord(next, 'shift', s.shiftId)
      if (rec) rec.stage = s.stage
    } else if (s.turnsToNext === 1) {
      // Preview one turn ahead of the next stage (life-shock spec §7.2).
      news.push({ kind: 'shift', shiftId: s.shiftId, text: def.stages[s.stage].preview })
    }
  }

  // 6. Event disclosure: resolve leads reaching 0 and start eras; follow-ups for the rest.
  const eventMods: Record<IndustryId, number> = { tech: 0, energy: 0, construction: 0, consumer: 0 }
  const stillActive: ActiveEvent[] = []
  let lastExposure = ''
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
    // Holdings note only when it differs from the previous result of this turn (avoids repeated lines).
    const exposure = exposureText(state, outcome.modifiers)
    next.lifeLog.push({
      age: toAge,
      text: `${yearsAgo}年前の「${def.omen}」→ ${outcome.text}${exposure === lastExposure ? '' : exposure}`,
    })
    if (exposure) lastExposure = exposure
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

  // 8. Personal events (personal stream, always two draws): layoff first, then an offer (rules §10.3).
  const layoffRoll = personal.next()
  const offerRoll = personal.next()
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
      next.lifeLog.push({ age: toAge, text: `${JOBS[lost].name}の職を失った` })
    } else if (offers.length > 0 && offerRoll < player.network / OFFER_NETWORK_DIVISOR) {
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

  // 9. Next omen: only events whose outcome can still come out before 80 (rules §10).
  if (toAge < END_AGE) news.push(...drawOmen(world, player, rng, toAge, false))

  // 10. Age, per-turn counters, retraining ends, milestones, end check.
  next.age = toAge
  player.pendingTraining = null
  player.changedJobThisTurn = false
  if (player.retraining) {
    player.retraining = false
    player.jobId = 'clerk'
    player.rank = 0
    player.careerPoints = 0
    next.lifeLog.push({ age: toAge, text: '学び直しを終え、事務職として働き始めた' })
  }
  if (!retired && isRetired(toAge)) {
    next.lifeLog.push({ age: toAge, text: `${JOBS[player.jobId].name}を退き、年金生活に入った` })
  }
  checkMilestones(next, { dividends, sideIncome, livingCost, beforeRetirement: !retired })
  if (toAge >= END_AGE) {
    next.finished = true
    player.decision = null
    for (const active of world.activeEvents) {
      next.lifeLog.push({ age: toAge, text: `「${EVENTS[active.eventId].omen}」の結末を見ないまま人生を終えた` })
    }
    next.lifeLog.push({ age: toAge, text: '80歳で人生の幕を閉じた' })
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
    eraImpact,
    economyBefore,
    economyAfter: world.economy,
    priceChanges,
    holdingsPnl,
    netWorthBefore,
    netWorthAfter: netWorth(next),
  }
  return next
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
  state.lifeLog.push({ age, text: `時代の流れ「${TRENDS[trendId].name}」が始まった` })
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
  state.lifeLog.push({ age, text: `時代の転換「${def.name}」が始まった` })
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
  ]
  for (const [id, ok] of reached) {
    if (ok && !state.milestones.some((m) => m.id === id)) state.milestones.push({ id, age: state.age })
  }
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
