// Static game data for Prototype 0.01. Values mirror docs/rules.md; change the doc first.
import type {
  EconomyState,
  EventId,
  IndustryId,
  JobId,
  NationId,
  OriginId,
  SkillId,
  Skills,
} from '../engine/types.ts'

export const START_AGE = 20
export const END_AGE = 80
export const YEARS_PER_TURN = 3
export const RETIREMENT_AGE = 65

/** Training cost = this × current level of the skill (rules §4). */
export const TRAINING_COST_PER_LEVEL = 100
export const SKILL_MAX = 10
export const INITIAL_SKILL_POINTS = 6

export const LIVING_COST_PER_YEAR = 200
export const PENSION_PER_YEAR = 90
export const DEBT_INTEREST_RATE = 0.1

export const PRICE_CHANGE_MIN = -0.6
export const PRICE_CHANGE_MAX = 1.0

export const OMEN_PROBABILITY = 0.6
/** Probability that a follow-up hints at the true outcome (rules §10). */
export const CLUE_ACCURACY = 0.75
export const MAX_ACTIVE_EVENTS = 2
/** An event cannot reappear while active or within this many turns of its last omen. */
export const OMEN_COOLDOWN_TURNS = 3

/** Event modifiers at or beyond this magnitude count as a "wave" in the prediction review (rules §12.2). */
export const WAVE_THRESHOLD = 0.15

export const SKILL_IDS: readonly SkillId[] = ['finance', 'tech', 'social']
export const INDUSTRY_IDS: readonly IndustryId[] = ['tech', 'energy', 'construction', 'consumer']
export const JOB_IDS: readonly JobId[] = ['clerk', 'engineer', 'analyst', 'sales']
export const NATION_IDS: readonly NationId[] = ['novaria', 'solania', 'verdia']
export const ORIGIN_IDS: readonly OriginId[] = ['wealthy', 'middle', 'modest']

export const SKILLS: Record<SkillId, { name: string; description: string }> = {
  finance: { name: '金融', description: '金融アナリストの就業条件・給与に効く' },
  tech: { name: '技術', description: 'エンジニアの就業条件・給与に効く' },
  social: { name: '対人', description: '営業の就業条件・給与に効く' },
}

export interface JobDef {
  name: string
  /** Skill required (>= minLevel) to take the job, or null for none. */
  requirement: { skill: SkillId; minLevel: number } | null
  /** Annual salary before nation modifiers. */
  annualSalary: (skills: Skills) => number
  formula: string
}

export const JOBS: Record<JobId, JobDef> = {
  clerk: {
    name: '事務職',
    requirement: null,
    annualSalary: (s) => 250 + 10 * Math.max(s.finance, s.tech, s.social),
    formula: '250 + 10 × 最大能力',
  },
  engineer: {
    name: 'エンジニア',
    requirement: { skill: 'tech', minLevel: 4 },
    annualSalary: (s) => 200 + 40 * s.tech,
    formula: '200 + 40 × 技術',
  },
  analyst: {
    name: '金融アナリスト',
    requirement: { skill: 'finance', minLevel: 4 },
    annualSalary: (s) => 200 + 40 * s.finance,
    formula: '200 + 40 × 金融',
  },
  sales: {
    name: '営業',
    requirement: { skill: 'social', minLevel: 4 },
    annualSalary: (s) => 180 + 45 * s.social,
    formula: '180 + 45 × 対人',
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
  tech: { name: 'テクノロジー', initialPrice: 100, baseGrowth: 0.08, volatility: 0.18, dividendYield: 0.01 },
  energy: { name: 'エネルギー', initialPrice: 100, baseGrowth: 0.04, volatility: 0.15, dividendYield: 0.06 },
  construction: { name: '建設・不動産', initialPrice: 100, baseGrowth: 0.05, volatility: 0.18, dividendYield: 0.04 },
  consumer: { name: '生活消費', initialPrice: 100, baseGrowth: 0.04, volatility: 0.08, dividendYield: 0.05 },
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
    baseGrowthBonus: { tech: 0.04 },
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

export interface EventOutcome {
  text: string
  probability: number
  /** Price modifier per industry for the resolving turn. */
  modifiers: Partial<Record<IndustryId, number>>
  forceRecession?: boolean
  /** Follow-up headline that hints at this outcome (shown during the lead, rules §10). */
  clue: string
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
        probability: 0.5,
        modifiers: { tech: 0.4, energy: 0.1 },
        clue: 'AIを導入した企業で生産性が大きく伸びたという報告が出る',
      },
      {
        text: '期待先行で失速',
        probability: 0.5,
        modifiers: { tech: -0.25 },
        clue: 'AIの実証実験で、期待ほどの成果が出ないという声が増える',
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
    omen: '若年人口の増加と賃金上昇',
    outcomes: [
      {
        text: '消費が拡大',
        probability: 0.7,
        modifiers: { consumer: 0.2, construction: 0.1 },
        clue: '新しい商業施設の売上が計画を上回る',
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
}

export const EVENT_IDS = Object.keys(EVENTS) as EventId[]
