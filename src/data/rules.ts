// Static game data for Prototype 0.02. Values mirror docs/rules.md; change the doc first.
import type {
  TownEffect,
  CompanyJobId,
  EconomyState,
  EventId,
  IndustryId,
  JobId,
  MilestoneId,
  NationId,
  OriginId,
  Plan,
  ShiftId,
  SkillId,
  Skills,
  TrendId,
} from '../engine/types.ts'
import { ALL_TILES_LINE, TOWN_FACE_NAME } from './pathsText.ts'
import { LAND_TOWN_EVENT_TEXT } from './landText.ts'

// Land-only town events (rules §21.3.1). Wording: f1 (landText.ts).
const ROUTE = LAND_TOWN_EVENT_TEXT.new_route
const SPRING = LAND_TOWN_EVENT_TEXT.new_spring
const STORM = LAND_TOWN_EVENT_TEXT.storm

export const START_AGE = 20
export const END_AGE = 80
export const YEARS_PER_TURN = 3
export const RETIREMENT_AGE = 65

/** @deprecated 0.01 training cost; kept only until the UI moves to study hours. */
export const TRAINING_COST_PER_LEVEL = 100
export const SKILL_MAX = 10
export const INITIAL_SKILL_POINTS = 6

// --- Time allocation (rules §4.0) ---
export const TIME_PER_TURN = 10
/** Work hours that earn exactly the base salary; more is overtime, less is part-time. */
export const FULL_TIME_HOURS = 8
export const DEFAULT_PLAN: Plan = { work: 8, study: 2, network: 0, side: 0, shop: 0, studyFocus: 'social' }
/** Study XP needed for the next level = this × current level. */
export const STUDY_XP_PER_LEVEL = 1

// --- Ranks (rules §5) ---
export interface RankDef {
  name: string
  salaryMultiplier: number
  /** Work hours accumulated in the current job needed for this rank. */
  careerPoints: number
  /** Minimum social skill (management) for this rank. */
  minSocial: number
}
export const RANKS: readonly RankDef[] = [
  { name: '一般', salaryMultiplier: 1, careerPoints: 0, minSocial: 0 },
  { name: '主任', salaryMultiplier: 1.15, careerPoints: 20, minSocial: 0 },
  { name: '課長', salaryMultiplier: 1.35, careerPoints: 40, minSocial: 4 },
  { name: '部長', salaryMultiplier: 1.6, careerPoints: 60, minSocial: 6 },
]

// --- Network (rules §4) ---
export const NETWORK_MAX = 100
export const NETWORK_GAIN_BASE = 5
export const NETWORK_GAIN_PER_SOCIAL = 0.5
export const NETWORK_DECAY = 0.1
/** Clue accuracy = base + bonus × network / NETWORK_MAX (rules §10.1). */
export const CLUE_ACCURACY_BASE = 0.75
export const CLUE_ACCURACY_NETWORK_BONUS = 0.2
/** Network needed to hear rumors about lead-1 omens. */
export const RUMOR_MIN_NETWORK = 20
/** Chance per turn of a job offer = network / this (rules §10.2). */
export const OFFER_NETWORK_DIVISOR = 400

// --- Side business (rules §4) ---
export const SIDE_MIN_TECH = 3
export const SIDE_PER_HOUR_BASE = 10
export const SIDE_PER_HOUR_PER_TECH = 6
/** Going independent after a layoff needs this tech level; work hours then count as side hours (rules §10.3). */
export const INDEPENDENT_MIN_TECH = 5
/** Side multiplier while independent, before retirement only (rules §10.3). */
export const INDEPENDENT_SIDE_MULTIPLIER = 1.5

// --- Trading (rules §7.1) ---
export const FEE_BASE = 0.01

// Portfolio policy (rules §18)
/** Weights move in steps of this many percent. */
export const PORTFOLIO_STEP = 10
/** Cash kept out of the investable money: this many years of the current living cost (rules §18.1). */
export const PORTFOLIO_RESERVE_YEARS = 1
export const FEE_DISCOUNT_PER_FINANCE = 0.001
/** Finance level needed to see the market view on pending omens. */
export const MARKET_VIEW_MIN_FINANCE = 5

export const LIVING_COST_PER_YEAR = 200
export const PENSION_PER_YEAR = 90
export const DEBT_INTEREST_RATE = 0.1
/** Layoff risk for every company job while the economy is in recession (max with eras, rules §10.3). */
export const RECESSION_LAYOFF_RISK = 0.06

export const PRICE_CHANGE_MIN = -0.6
export const PRICE_CHANGE_MAX = 1.0

export const OMEN_PROBABILITY = 0.6
export const MAX_ACTIVE_EVENTS = 2
/** An event cannot reappear while active or within this many turns of its last omen. */
export const OMEN_COOLDOWN_TURNS = 3
/** An event's omen appears at most this many times in one life (rules §10, R-1). */
export const OMEN_MAX_PER_LIFE = 2

/** Event modifiers at or beyond this magnitude count as a "wave" in the prediction review (rules §12.2). */
export const WAVE_THRESHOLD = 0.15

export const SKILL_IDS: readonly SkillId[] = ['finance', 'tech', 'social']
export const INDUSTRY_IDS: readonly IndustryId[] = ['tech', 'energy', 'construction', 'consumer']
/** Jobs the player can choose; `unemployed` and `independent` are states, not choices. */
export const JOB_IDS: readonly CompanyJobId[] = ['clerk', 'engineer', 'analyst', 'sales', 'rnd', 'planning']
export const NATION_IDS: readonly NationId[] = ['novaria', 'solania', 'verdia']
export const ORIGIN_IDS: readonly OriginId[] = ['wealthy', 'middle', 'modest']

export const SKILLS: Record<SkillId, { name: string; description: string }> = {
  finance: { name: '金融', description: '金融系の仕事に効く。売買手数料が安くなり、5以上で前兆の「市場の見方」が分かる' },
  tech: { name: '技術', description: '技術系の仕事に効く。3以上で副業ができ、高いほど副業で稼げる' },
  social: { name: '対人', description: '営業の仕事と管理職への昇進に効く。人脈が増えやすくなる' },
}

export interface JobDef {
  name: string
  /** Skills required (each >= minLevel) to take the job. */
  requirements: readonly { skill: SkillId; minLevel: number }[]
  /** @deprecated first entry of `requirements` (or null); kept for the 0.01 UI. */
  requirement: { skill: SkillId; minLevel: number } | null
  /** Annual salary before nation modifiers. */
  annualSalary: (skills: Skills) => number
  formula: string
}

export const JOBS: Record<JobId, JobDef> = {
  clerk: {
    name: '事務職',
    requirements: [],
    requirement: null,
    annualSalary: (s) => 250 + 10 * Math.max(s.finance, s.tech, s.social),
    formula: '250 + 10 × 最大能力',
  },
  engineer: {
    name: 'エンジニア',
    requirements: [{ skill: 'tech', minLevel: 4 }],
    requirement: { skill: 'tech', minLevel: 4 },
    annualSalary: (s) => 200 + 40 * s.tech,
    formula: '200 + 40 × 技術',
  },
  analyst: {
    name: '金融アナリスト',
    requirements: [{ skill: 'finance', minLevel: 4 }],
    requirement: { skill: 'finance', minLevel: 4 },
    annualSalary: (s) => 200 + 40 * s.finance,
    formula: '200 + 40 × 金融',
  },
  sales: {
    name: '営業',
    requirements: [{ skill: 'social', minLevel: 4 }],
    requirement: { skill: 'social', minLevel: 4 },
    annualSalary: (s) => 180 + 45 * s.social,
    formula: '180 + 45 × 対人',
  },
  rnd: {
    name: '研究開発',
    requirements: [
      { skill: 'tech', minLevel: 6 },
      { skill: 'finance', minLevel: 3 },
    ],
    requirement: { skill: 'tech', minLevel: 6 },
    annualSalary: (s) => 280 + 30 * s.tech + 15 * s.finance,
    formula: '280 + 30 × 技術 + 15 × 金融',
  },
  planning: {
    name: '経営企画',
    requirements: [
      { skill: 'finance', minLevel: 5 },
      { skill: 'social', minLevel: 5 },
    ],
    requirement: { skill: 'finance', minLevel: 5 },
    annualSalary: (s) => 260 + 25 * s.finance + 25 * s.social,
    formula: '260 + 25 × 金融 + 25 × 対人',
  },
  unemployed: {
    name: '無職',
    requirements: [],
    requirement: null,
    annualSalary: () => 0,
    formula: '給与なし',
  },
  independent: {
    name: '独立',
    requirements: [{ skill: 'tech', minLevel: INDEPENDENT_MIN_TECH }],
    requirement: { skill: 'tech', minLevel: INDEPENDENT_MIN_TECH },
    annualSalary: () => 0,
    formula: '給与なし（仕事時間も副業として稼ぐ。65歳まで副業倍率×1.5）',
  },
}

export interface IndustryDef {
  name: string
  initialPrice: number
  baseGrowth: number
  volatility: number
  dividendYield: number
}

export const INDUSTRIES: Record<IndustryId, IndustryDef> = {
  tech: { name: 'テクノロジー', initialPrice: 100, baseGrowth: 0.04, volatility: 0.22, dividendYield: 0.01 },
  energy: { name: 'エネルギー', initialPrice: 100, baseGrowth: 0.02, volatility: 0.15, dividendYield: 0.04 },
  construction: { name: '建設・不動産', initialPrice: 100, baseGrowth: 0.03, volatility: 0.18, dividendYield: 0.04 },
  consumer: { name: '生活消費', initialPrice: 100, baseGrowth: 0.02, volatility: 0.08, dividendYield: 0.05 },
}

export interface EconomyDef {
  name: string
  modifier: number
  /** Transition probabilities to boom / normal / recession. */
  next: Record<EconomyState, number>
}

export const ECONOMY: Record<EconomyState, EconomyDef> = {
  boom: { name: '好況', modifier: 0.06, next: { boom: 0.5, normal: 0.4, recession: 0.1 } },
  normal: { name: '平常', modifier: 0, next: { boom: 0.2, normal: 0.6, recession: 0.2 } },
  recession: { name: '不況', modifier: -0.1, next: { boom: 0.15, normal: 0.45, recession: 0.4 } },
}

export const ECONOMY_ORDER: readonly EconomyState[] = ['boom', 'normal', 'recession']

export interface NationDef {
  name: string
  tagline: string
  description: string
  baseGrowthBonus: Partial<Record<IndustryId, number>>
  volatilityBonus: Partial<Record<IndustryId, number>>
  salaryMultiplier: Partial<Record<JobId, number>>
  livingCostMultiplier: number
  eventWeight: Partial<Record<EventId, number>>
}

export const NATIONS: Record<NationId, NationDef> = {
  novaria: {
    name: 'ノヴァリア',
    tagline: '技術・研究の国',
    description:
      '研究機関とスタートアップが集まる技術立国。テクノロジー株が伸びやすく、エンジニアの年収が高い。ただし雇用競争が激しく、事務職と営業の年収は低め。AIや新エネルギーのニュースが多い。',
    baseGrowthBonus: { tech: 0.02 },
    volatilityBonus: {},
    salaryMultiplier: { engineer: 1.2, clerk: 0.9, sales: 0.9 },
    livingCostMultiplier: 1,
    eventWeight: { ai_boom: 2, new_energy: 2 },
  },
  solania: {
    name: 'ソラニア',
    tagline: '資源・エネルギーの国',
    description:
      '豊富な地下資源を持つ資源国。エネルギー株は伸びやすいが値動きも荒い。資源の需給やインフラ計画のニュースが多い。',
    baseGrowthBonus: { energy: 0.04 },
    volatilityBonus: { energy: 0.1 },
    salaryMultiplier: {},
    livingCostMultiplier: 1,
    eventWeight: { resource_crunch: 2, infra_plan: 2 },
  },
  verdia: {
    name: 'ヴェルディア',
    tagline: '成熟した金融大国',
    description:
      '成熟した金融市場を持つ先進国。全体の成長は鈍く生活費も高いが、金融アナリストの年収が高い。金利や金融危機のニュースが多い。',
    baseGrowthBonus: { tech: -0.01, energy: -0.01, construction: -0.01, consumer: -0.01 },
    volatilityBonus: {},
    salaryMultiplier: { analyst: 1.2 },
    livingCostMultiplier: 1.2,
    eventWeight: { rate_hike: 2, financial_crisis: 2 },
  },
}

export interface OriginDef {
  name: string
  description: string
  initialCash: number
  skillBonus: SkillId
  skillBonusAmount: number
}

export const ORIGINS: Record<OriginId, OriginDef> = {
  wealthy: {
    name: '資産家の家庭',
    description: 'まとまった元手を持って社会に出る。家業の影響で金融に明るい。',
    initialCash: 2500,
    skillBonus: 'finance',
    skillBonusAmount: 1,
  },
  middle: {
    name: '技術者の家庭',
    description: '親は技術者。手元資金はそこそこで、技術に親しんで育った。',
    initialCash: 300,
    skillBonus: 'tech',
    skillBonusAmount: 2,
  },
  modest: {
    name: '商店を営む家庭',
    description: '手元資金はほとんどない。店先で育ち、人と話すのが得意。',
    initialCash: 50,
    skillBonus: 'social',
    skillBonusAmount: 2,
  },
}

// --- Eras: trends (§9.1, a few turns) and shifts (§9.2, permanent with stages) ---
/** What an era does while it is active. Overlaps: growth adds, multipliers multiply, layoff risk takes the max. */
export interface EraEffect {
  /** Added to the industry's growth rate every turn while active. */
  industryGrowth: Partial<Record<IndustryId, number>>
  /** Multiplies the job's salary while active. */
  salaryMultiplier: Partial<Record<JobId, number>>
  /** Chance per turn of being laid off from the job while active. */
  layoffRisk: Partial<Record<JobId, number>>
  livingCostMultiplier: number
  sideMultiplier: number
  pensionMultiplier: number
}

export interface TrendDef extends EraEffect {
  name: string
  description: string
  turns: number
  /** Trend started when this one ends (rules §9.1). */
  next?: TrendId
}

export const TRENDS: Record<TrendId, TrendDef> = {
  ai_winter: {
    name: 'AIの冬',
    description: 'AIへの期待がしぼみ、技術系の投資と採用が冷え込んでいる。',
    turns: 2,
    industryGrowth: { tech: -0.03 },
    salaryMultiplier: { engineer: 0.9 },
    layoffRisk: { engineer: 0.12, rnd: 0.08 },
    livingCostMultiplier: 1,
    sideMultiplier: 0.9,
    pensionMultiplier: 1,
  },
  financial_slump: {
    name: '金融不況',
    description: '金融危機の後遺症で、金融と営業の現場が人員を減らしている。',
    turns: 3,
    industryGrowth: { tech: -0.02, energy: -0.02, construction: -0.02, consumer: -0.02 },
    salaryMultiplier: { analyst: 0.8, planning: 0.9 },
    layoffRisk: { analyst: 0.2, sales: 0.12, planning: 0.1, clerk: 0.08 },
    livingCostMultiplier: 1,
    sideMultiplier: 1,
    pensionMultiplier: 1,
  },
  resource_shock: {
    name: '資源高',
    description: '資源価格の高騰で、暮らしのコストが上がっている。',
    turns: 2,
    industryGrowth: { energy: 0.03 },
    salaryMultiplier: {},
    layoffRisk: {},
    livingCostMultiplier: 1.15,
    sideMultiplier: 1,
    pensionMultiplier: 1,
  },
  housing_slump: {
    name: '住宅不況',
    description: 'バブル崩壊の後で住宅が売れず、営業の現場が苦しい。',
    turns: 3,
    industryGrowth: { construction: -0.04 },
    salaryMultiplier: { sales: 0.9 },
    layoffRisk: { sales: 0.12, planning: 0.06 },
    livingCostMultiplier: 1,
    sideMultiplier: 1,
    pensionMultiplier: 1,
  },
  consumer_era: {
    name: '消費拡大期',
    description: '若い世代の消費が旺盛で、売る仕事が報われる。',
    turns: 3,
    industryGrowth: { consumer: 0.03 },
    salaryMultiplier: { sales: 1.15 },
    layoffRisk: {},
    livingCostMultiplier: 1.05,
    sideMultiplier: 1.1,
    pensionMultiplier: 1,
  },
  green_shift: {
    name: '脱炭素の時代',
    description: 'エネルギーの主役が入れ替わりつつある。研究と技術に追い風。',
    turns: 4,
    industryGrowth: { energy: -0.03, tech: 0.02 },
    salaryMultiplier: { rnd: 1.15, engineer: 1.1 },
    layoffRisk: {},
    livingCostMultiplier: 1,
    sideMultiplier: 1,
    pensionMultiplier: 1,
  },
  tourism_era: {
    name: '観光の時代',
    description: '海外からの観光客で街がにぎわい、消費と建設が伸びている。',
    turns: 3,
    industryGrowth: { consumer: 0.02, construction: 0.02 },
    salaryMultiplier: { sales: 1.1 },
    layoffRisk: {},
    livingCostMultiplier: 1.05,
    sideMultiplier: 1.1,
    pensionMultiplier: 1,
  },
  construction_boom: {
    name: '建設ブーム',
    description: '大規模インフラ計画で、建設と計画の仕事が増えている。',
    turns: 3,
    industryGrowth: { construction: 0.03 },
    salaryMultiplier: { planning: 1.1 },
    layoffRisk: {},
    livingCostMultiplier: 1,
    sideMultiplier: 1,
    pensionMultiplier: 1,
  },
  pandemic_wave: {
    name: '感染症の流行',
    description: '人が出歩かなくなり、店や営業の現場が止まった。家で過ごすためのネットの仕事は忙しい。',
    turns: 2,
    industryGrowth: { tech: 0.05, consumer: -0.06, energy: -0.03 },
    salaryMultiplier: { sales: 0.7, clerk: 0.95, engineer: 1.05 },
    layoffRisk: { sales: 0.2, clerk: 0.06 },
    livingCostMultiplier: 0.9,
    sideMultiplier: 1.2,
    pensionMultiplier: 1,
    next: 'rebound_boom',
  },
  rebound_boom: {
    name: '反動の消費ブーム',
    description: '流行が収まり、我慢していた外出と買い物が一気に戻ってきた。',
    turns: 1,
    industryGrowth: { consumer: 0.08, construction: 0.02 },
    salaryMultiplier: { sales: 1.1 },
    layoffRisk: {},
    livingCostMultiplier: 1,
    sideMultiplier: 1,
    pensionMultiplier: 1,
  },
}

export const TREND_IDS = Object.keys(TRENDS) as TrendId[]

export interface ShiftStageDef extends EraEffect {
  name: string
  /** Time advances spent in this stage before the next one (ignored for the last stage). */
  turns: number
  /** News shown one turn before entering this stage (unused for stage 1). */
  preview: string
}

export interface ShiftDef {
  name: string
  description: string
  stages: readonly ShiftStageDef[]
}

/** Permanent era shifts (rules §9.2). Each stage's effect replaces the previous stage's. */
export const SHIFTS: Record<ShiftId, ShiftDef> = {
  ai_spread: {
    name: 'AIの普及',
    description: 'AIが仕事に入り込み、定型の仕事から順に置き換わっていく。',
    stages: [
      {
        name: '実用化',
        turns: 2,
        preview: '',
        industryGrowth: { tech: 0.04 },
        salaryMultiplier: { engineer: 1.25, rnd: 1.25, clerk: 0.85 },
        layoffRisk: { clerk: 0.1 },
        livingCostMultiplier: 1,
        sideMultiplier: 1.3,
        pensionMultiplier: 1,
      },
      {
        name: '業務の自動化',
        turns: 2,
        preview: 'AIの導入が金融や営業の現場にも広がりつつある',
        industryGrowth: { tech: 0.03 },
        salaryMultiplier: { engineer: 1.35, rnd: 1.35, clerk: 0.6, analyst: 0.85, sales: 0.95 },
        layoffRisk: { clerk: 0.3, analyst: 0.1 },
        livingCostMultiplier: 1,
        sideMultiplier: 1.3,
        pensionMultiplier: 1,
      },
      {
        name: '定型業務の消滅',
        turns: 0,
        preview: '書類仕事のほとんどをAIに任せる会社が多数派になりつつある',
        industryGrowth: { tech: 0.02 },
        salaryMultiplier: { engineer: 1.4, rnd: 1.4, clerk: 0.4, analyst: 0.75, planning: 1.1 },
        layoffRisk: { clerk: 0.5, analyst: 0.2 },
        livingCostMultiplier: 1,
        sideMultiplier: 1.3,
        pensionMultiplier: 1,
      },
    ],
  },
  aging: {
    name: '少子高齢化',
    description: '支える世代が減り、年金は細り、社会保険料は重くなった。',
    stages: [
      {
        name: '社会保障の見直し',
        turns: 0,
        preview: '',
        industryGrowth: { consumer: -0.01, construction: -0.01 },
        salaryMultiplier: {},
        layoffRisk: {},
        livingCostMultiplier: 1.05,
        sideMultiplier: 1,
        pensionMultiplier: 0.8,
      },
    ],
  },
}

export const SHIFT_IDS = Object.keys(SHIFTS) as ShiftId[]

// --- Personal events (rules §10.2) ---
export const LAYOFF_OPTIONS = {
  reemploy: { label: '事務職で再就職する', description: '役職は一般から。すぐに収入が戻る。' },
  retrain: { label: '学び直す', description: '次の3年は無給だが、学習の効率が2倍になる。その後は事務職から。' },
  independent: {
    label: '副業を本業にする（独立）',
    description: `給与はなくなるが、仕事時間も副業として稼ぎ、副業の稼ぎが1.5倍になる（65歳まで）。技術${INDEPENDENT_MIN_TECH}以上。`,
  },
} as const
export const OFFER_OPTIONS = {
  accept: { label: '誘いを受ける', description: '今の役職のまま、選んだ職に移る。' },
  decline: { label: '断る', description: '今の仕事を続ける。' },
} as const

export const MILESTONES: Record<MilestoneId, { name: string }> = {
  first_dividend: { name: '初めての配当' },
  rank_1: { name: '主任に昇進' },
  rank_2: { name: '課長に昇進' },
  rank_3: { name: '部長に昇進' },
  networth_10k: { name: '純資産1万' },
  networth_50k: { name: '純資産5万' },
  fire: { name: '配当と副業で生活費をまかなえた' },
  waves_3: { name: '大きな波を3回当てた' },
  dual_expert: { name: '2つの能力が7以上' },
  comeback: { name: '失業前の年収に戻った' },
  home_owner: { name: '家を持った' },
  shop_fame: { name: '店の評判が最高になった' },
  partner: { name: '誰かと暮らし始めた' },
  town_figure: { name: TOWN_FACE_NAME },
  whole_town: { name: ALL_TILES_LINE },
}

/** Titles per result axis (rules §12.4). The first entry whose condition holds is used. */
export const LIFE_TITLES = {
  assets: [
    { min: 50000, title: '大富豪' },
    { min: 20000, title: '資産家' },
    { min: 5000, title: '堅実な蓄え' },
    { min: 0, title: 'つましい暮らし' },
    { min: Number.NEGATIVE_INFINITY, title: '借金を抱えて' },
  ],
  career: ['現場ひとすじ', '頼れる主任', '現場を率いる課長', '部長まで上り詰めた'],
  prediction: [
    { min: 0.75, title: '時代を読む人' },
    { min: 0.5, title: '勘のいい人' },
    { min: 0, title: '波にもまれた人' },
  ],
  predictionNone: '凪の人生',
  freedom: [
    { maxAge: 45, title: '早くに自由を得た' },
    { maxAge: 80, title: '自由を手にした' },
  ],
  freedomNone: '最後まで働いた',
} as const

export interface EventOutcome {
  text: string
  probability: number
  /** Price modifier per industry for the resolving turn. */
  modifiers: Partial<Record<IndustryId, number>>
  forceRecession?: boolean
  /** Trend started (or refreshed) by this outcome (rules §9.1). */
  trend?: TrendId
  /** Permanent shift started by this outcome (rules §9.2). The event is never drawn again once it starts. */
  shift?: ShiftId
  /** Follow-up headline that hints at this outcome (shown during the lead, rules §10). */
  clue: string
  /** Lasting changes to the home town (rules §16.6). */
  town?: TownEffect[]
}

export interface EventDef {
  lead: number
  omen: string
  outcomes: EventOutcome[]
}

const ALL = (v: number): Record<IndustryId, number> => ({
  tech: v,
  energy: v,
  construction: v,
  consumer: v,
})

export const EVENTS: Record<EventId, EventDef> = {
  ai_boom: {
    lead: 2,
    omen: '汎用AIの研究投資が急増',
    outcomes: [
      {
        text: '実用化に成功',
        probability: 0.7,
        modifiers: { tech: 0.4, energy: 0.1 },
        clue: 'AIを導入した企業で生産性が大きく伸びたという報告が出る',
        shift: 'ai_spread',
      },
      {
        text: '期待先行で失速',
        probability: 0.3,
        modifiers: { tech: -0.25 },
        clue: 'AIの実証実験で、期待ほどの成果が出ないという声が増える',
        trend: 'ai_winter',
      },
    ],
  },
  resource_crunch: {
    lead: 1,
    omen: '海外の主要産出国で資源の供給不安',
    outcomes: [
      {
        text: '供給不足が深刻化',
        probability: 0.6,
        modifiers: { energy: 0.35, consumer: -0.1, construction: -0.05 },
        clue: '海外の産出国で輸出規制の議論が始まる',
        trend: 'resource_shock',
      },
      {
        text: '新規鉱床で解消',
        probability: 0.4,
        modifiers: { energy: -0.2 },
        clue: '海外で大型の新規鉱床の探査が進む',
      },
    ],
  },
  housing_heat: {
    lead: 2,
    omen: '住宅ローン残高が過去最高',
    outcomes: [
      {
        text: '住宅バブルが継続',
        probability: 0.4,
        modifiers: { construction: 0.3 },
        clue: '住宅の購入希望者が依然として列をなす',
      },
      {
        text: 'バブル崩壊',
        probability: 0.6,
        modifiers: { construction: -0.4, consumer: -0.1 },
        clue: '住宅ローンの延滞率がじわりと上がり始める',
        trend: 'housing_slump',
      },
    ],
  },
  rate_hike: {
    lead: 1,
    omen: '中央銀行が利上げを示唆',
    outcomes: [
      {
        text: '利上げを実施',
        probability: 0.7,
        modifiers: { construction: -0.2, tech: -0.1, consumer: -0.05 },
        clue: '物価上昇が続き、中央銀行総裁が強気の発言',
      },
      {
        text: '金利を据え置き',
        probability: 0.3,
        modifiers: ALL(0.05),
        clue: '景気の減速を示す指標が相次ぐ',
      },
    ],
  },
  consumer_boom: {
    lead: 2,
    omen: '賃金上昇と消費意欲の高まり',
    outcomes: [
      {
        text: '消費が拡大',
        probability: 0.7,
        modifiers: { consumer: 0.2, construction: 0.1 },
        clue: '新しい商業施設の売上が計画を上回る',
        trend: 'consumer_era',
      },
      {
        text: '期待外れに終わる',
        probability: 0.3,
        modifiers: { consumer: -0.05 },
        clue: '若者の貯蓄志向が強まっているとの調査結果',
      },
    ],
  },
  new_energy: {
    lead: 2,
    omen: '次世代電池の量産試験が始まる',
    outcomes: [
      {
        text: '量産化に成功',
        probability: 0.4,
        modifiers: { tech: 0.2, energy: -0.3 },
        clue: '量産ラインの歩留まりが改善したと報じられる',
        trend: 'green_shift',
      },
      {
        text: '量産化が延期',
        probability: 0.6,
        modifiers: { tech: -0.05, energy: 0.05 },
        clue: '試験工場で品質問題が見つかったと報じられる',
      },
    ],
  },
  financial_crisis: {
    lead: 1,
    omen: '大手金融機関の不良債権が報道',
    outcomes: [
      {
        text: '金融危機に発展',
        probability: 0.4,
        modifiers: ALL(-0.3),
        forceRecession: true,
        clue: '他の金融機関にも不良債権が飛び火する',
        trend: 'financial_slump',
      },
      {
        text: '公的支援で沈静化',
        probability: 0.6,
        modifiers: ALL(0.05),
        clue: '政府が金融機関への資本注入を検討',
      },
    ],
  },
  infra_plan: {
    lead: 2,
    omen: '政府が大規模インフラ計画を検討',
    outcomes: [
      {
        text: '計画が承認',
        probability: 0.6,
        modifiers: { construction: 0.25, energy: 0.1 },
        clue: '与党内で計画への支持が広がる',
        trend: 'construction_boom',
      },
      {
        text: '財源不足で縮小',
        probability: 0.4,
        modifiers: { construction: -0.1 },
        clue: '財政赤字の拡大を懸念する声が強まる',
      },
    ],
  },
  chip_shortage: {
    lead: 1,
    omen: '海外で半導体工場の操業停止が相次ぐ',
    outcomes: [
      {
        text: '供給不足が長期化',
        probability: 0.6,
        modifiers: { tech: -0.2, consumer: -0.05 },
        clue: '電子部品の納期が1年以上に延びる',
      },
      {
        text: '早期に復旧',
        probability: 0.4,
        modifiers: { tech: 0.15 },
        clue: '海外の工場で再稼働の目処が立つ',
      },
    ],
  },
  tourism_boom: {
    lead: 2,
    omen: '海外からの観光客が急増している',
    outcomes: [
      {
        text: '観光ブームが定着',
        probability: 0.6,
        modifiers: { consumer: 0.2, construction: 0.15 },
        clue: 'ホテルの新規建設計画が相次ぐ',
        trend: 'tourism_era',
      },
      {
        text: '一過性で終わる',
        probability: 0.4,
        modifiers: { consumer: -0.1 },
        clue: '観光客数の伸びが鈍り始める',
      },
    ],
  },
  carbon_tax: {
    lead: 2,
    omen: '政府が炭素税の導入を検討',
    outcomes: [
      {
        text: '炭素税の導入が決定',
        probability: 0.6,
        modifiers: { energy: -0.25, tech: 0.1 },
        clue: '主要政党が導入で合意に近づく',
        trend: 'green_shift',
      },
      {
        text: '導入は見送り',
        probability: 0.4,
        modifiers: { energy: 0.1 },
        clue: '産業界の反対で議論が難航する',
      },
    ],
  },
  trade_dispute: {
    lead: 1,
    omen: '海外で貿易摩擦が激化',
    outcomes: [
      {
        text: '関税の引き上げ合戦に',
        probability: 0.5,
        modifiers: { tech: -0.15, consumer: -0.15 },
        clue: '海外の主要国が報復関税を表明する',
      },
      {
        text: '交渉で合意',
        probability: 0.5,
        modifiers: ALL(0.05),
        clue: '海外で首脳会談の開催が決まる',
      },
    ],
  },
  pandemic: {
    lead: 1,
    omen: '海外で原因不明の感染症が広がり始めた',
    outcomes: [
      {
        text: '世界的な流行に発展',
        probability: 0.5,
        modifiers: { tech: 0.25, consumer: -0.25, energy: -0.15 },
        clue: '各国で入国制限を検討する動きが出ている',
        trend: 'pandemic_wave',
      },
      {
        text: '封じ込めに成功',
        probability: 0.5,
        modifiers: { consumer: 0.05 },
        clue: '発生地で新規の感染者数が減り始めた',
      },
    ],
  },
  aging_society: {
    lead: 2,
    omen: '出生率の低下が過去最低を更新',
    outcomes: [
      {
        text: '社会保障の見直しが決定',
        probability: 0.7,
        modifiers: { consumer: -0.05, construction: -0.05 },
        clue: '年金の給付水準を引き下げる案が議論され始めた',
        shift: 'aging',
      },
      {
        text: '子育て支援策で出生率が持ち直す',
        probability: 0.3,
        modifiers: { consumer: 0.05 },
        clue: '子育て世帯向けの支援策に予算がつきそうだ',
      },
    ],
  },
  // --- Town events (rules §16.6). Wording: f1. ---
  new_station: {
    lead: 2,
    omen: '町の外れに新しい駅をつくる計画が持ち上がった',
    outcomes: [
      {
        text: '新しい駅が開業した',
        probability: 0.65,
        modifiers: { construction: 0.1 },
        clue: '予定地で測量が始まり、仮囲いが立った',
        town: [{ kind: 'newStation' }, { kind: 'vigor', amount: 10, reason: 'newStation' }],
      },
      {
        text: '新駅の計画が白紙に戻った',
        probability: 0.35,
        modifiers: { construction: -0.05 },
        clue: '鉄道会社が「採算を見直す」と発表した',
      },
    ],
  },
  big_store: {
    lead: 1,
    omen: '駅前に大型商業施設の出店計画',
    outcomes: [
      {
        text: '駅前に大型店が開業した',
        probability: 0.6,
        modifiers: { consumer: 0.05 },
        clue: '出店の届け出が受理され、工事の日程が決まった',
        town: [
          { kind: 'traffic', district: 'station', amount: 10 },
          { kind: 'traffic', district: 'shops', amount: -15 },
          { kind: 'vigor', amount: 5, reason: 'bigStore' },
        ],
      },
      {
        text: '地元の反対で、大型店の計画が撤回された',
        probability: 0.4,
        modifiers: {},
        clue: '商店街の反対の署名が、町の人口の半分を超えた',
        town: [{ kind: 'traffic', district: 'shops', amount: 5 }],
      },
    ],
  },
  lumistone: {
    lead: 2,
    omen: '町の地下の古い坑道で、淡く光る鉱石が見つかったという噂',
    outcomes: [
      {
        text: '新しい鉱物「灯石（ともしいし）」と確認された',
        probability: 0.5,
        modifiers: { energy: 0.25, tech: 0.05 },
        clue: '調査団が坑道に入った。昼に日を浴びた石が、夜じゅう光り続けたという',
        town: [
          { kind: 'traffic', district: 'factory', amount: 20 },
          { kind: 'nearTraffic', district: 'factory', amount: 10 },
          { kind: 'price', district: 'factory', multiplier: 1.3 },
          { kind: 'vigor', amount: 10, reason: 'lumistone' },
        ],
      },
      {
        text: 'ただの石英だった',
        probability: 0.5,
        modifiers: { energy: -0.05 },
        clue: '「光って見えたのは、坑道の明かりの照り返しでは」との声が出ている',
      },
    ],
  },
  // The sea's new station: a sandy beach becomes a port; more goods to trade (rules §21.3.1).
  new_route: {
    lead: 2,
    omen: ROUTE.omen,
    outcomes: [
      {
        text: ROUTE.outcomes[0].text,
        probability: 0.65,
        modifiers: { consumer: 0.1 },
        clue: ROUTE.outcomes[0].clue,
        town: [{ kind: 'newStation' }, { kind: 'vigor', amount: 10, reason: 'newRoute' }],
      },
      { text: ROUTE.outcomes[1].text, probability: 0.35, modifiers: { consumer: -0.05 }, clue: ROUTE.outcomes[1].clue },
    ],
  },
  // The valley's new station: rocks become the hot-spring town; inns get built.
  new_spring: {
    lead: 2,
    omen: SPRING.omen,
    outcomes: [
      {
        text: SPRING.outcomes[0].text,
        probability: 0.65,
        modifiers: { construction: 0.1 },
        clue: SPRING.outcomes[0].clue,
        town: [{ kind: 'newStation' }, { kind: 'vigor', amount: 10, reason: 'newSpring' }],
      },
      { text: SPRING.outcomes[1].text, probability: 0.35, modifiers: { construction: -0.05 }, clue: SPRING.outcomes[1].clue },
    ],
  },
  // The sea's storm: the player's buildings on the shore take damage; stocks do not move.
  storm: {
    lead: 1,
    omen: STORM.omen,
    outcomes: [
      {
        text: STORM.outcomes[0].text,
        probability: 0.5,
        modifiers: {},
        clue: STORM.outcomes[0].clue,
        town: [{ kind: 'coastDamage', amount: 20 }],
      },
      { text: STORM.outcomes[1].text, probability: 0.5, modifiers: {}, clue: STORM.outcomes[1].clue },
    ],
  },
}

export const EVENT_IDS = Object.keys(EVENTS) as EventId[]
