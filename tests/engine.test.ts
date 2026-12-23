import { describe, expect, test } from 'vitest'
import { legacyLines } from '../src/ui/family.ts'
import { districtName } from '../src/ui/land.ts'
import { LIFE_EVENT_IDS, LIFE_EVENTS } from '../src/data/lifeEvents.ts'
import { LIFE_EVENT_TEXT } from '../src/data/lifeEventText.ts'
import { LINK_BODY_TEXT } from '../src/data/linkText.ts'
import { townEventLine } from '../src/data/townEventText.ts'
import { LINE_ONLY_LINKS, LINK_WEIGHTS } from '../src/data/links.ts'
import { LOTTERY_EXPECTED_RETURN, LOTTERY_PRIZES, SHOPS } from '../src/data/possessions.ts'
import { EVENTS, INDUSTRY_IDS, JOBS, ORIGINS, RANKS } from '../src/data/rules.ts'
import { PEOPLE, PERSON_IDS } from '../src/data/people.ts'
import { DISTRICTS, TOWN_LAYOUT } from '../src/data/town.ts'
import { LAND_IDS, LANDS } from '../src/data/lands.ts'
import { otherLandNewsLine } from '../src/data/landText.ts'
import { ALL_TILES_LINE, rivalBoughtLine, rivalOfferAcceptedLine, rivalShopOpenedLine, TOWN_FACE_LINE } from '../src/data/pathsText.ts'
import {
  annualLivingCost,
  canRecur,
  annualSalary,
  cashReserve,
  investable,
  applyAction,
  averageCost,
  bigEventChance,
  createGame,
  currentEras,
  eraEffects,
  districtPrice,
  buyPrice,
  tileOwner,
  vigorMultiplier,
  livingTile,
  repairCost,
  shopProjection,
  tilePrice,
  tileDistrict,
  tileTraffic,
  industryParams,
  activeFlags,
  investmentView,
  lifeEventDecision,
  meetCandidates,
  personAge,
  lifeLinks,
  moveCost,
  landMoveCost,
  eventContext,
  offerChance,
  lifeEventWeight,
  proposeChance,
  lifeScores,
  netWorth,
  pendingEvents,
  PERSONAL_DRAWS_PER_TURN,
  salaryAt,
  savingsDraw,
  shopFixedCost,
  tradeFeeRate,
  stockValue,
  townValue,
  shopsValue,
  unrealizedPnl,
} from '../src/engine/game.ts'
import { Rng } from '../src/engine/rng.ts'
import type { Action, EventId, EventRecord, GameState, LandId, LifeEventId, NationId, PersonId } from '../src/engine/types.ts'

/**
 * The world stream's part of the world: the town's vigor (and, from §20.2.3, who owns what) follows the player,
 * so it is left out (rules §13, §20.2).
 */
function worldSeries(s: GameState) {
  const { town, otherTowns, ...rest } = s.world
  const part = ({ layout, traffic, nearTraffic, priceMultiplier, stationSite }: GameState['world']['town']) => ({
    layout,
    traffic,
    nearTraffic,
    priceMultiplier,
    stationSite,
  })
  // Every land's town, keyed by land, whichever land the player lives in (rules §21.3.1, §21.5).
  const towns = { ...Object.fromEntries(Object.entries(otherTowns).map(([l, t]) => [l, part(t!)])), [s.player.land]: part(town) }
  return { ...rest, towns }
}

function act(state: GameState, action: Action): GameState {
  const result = applyAction(state, action)
  if (!result.ok) throw new Error(`${action.type} rejected: ${result.error.code}`)
  return result.state
}

function errorCode(state: GameState, action: Action): string | null {
  const result = applyAction(state, action)
  return result.ok ? null : result.error.code
}

const advance = (s: GameState) => act(s, { type: 'ADVANCE_TIME' })
/** Portfolio weights with everything in one key (an industry or cash), rules §18. */
const allIn = (id: string): Record<string, number> => ({ tech: 0, energy: 0, construction: 0, consumer: 0, cash: 0, [id]: 100 })

/**
 * Resolves pending personal decisions until none is left (a choice can bring another, e.g. burnout's offer):
 * the passive choice keeps things simple, the active one takes risks.
 */
function decide(s: GameState, style: 'passive' | 'active'): GameState {
  for (let i = 0; i < 3 && s.player.decision; i++) s = decideOnce(s, style)
  return s
}

function decideOnce(s: GameState, style: 'passive' | 'active'): GameState {
  const d = s.player.decision
  if (!d) return s
  if (d.kind === 'event') {
    // Life events list the bold choice first and the cautious one last (lifeEvents.ts).
    const options = d.options.filter((o) => o.available)
    for (const o of style === 'active' ? options : [...options].reverse()) {
      const r = applyAction(s, { type: 'RESOLVE_DECISION', optionId: o.id, personId: o.personId })
      if (r.ok) return r.state
    }
    throw new Error(`no option could be chosen for ${d.eventId}`)
  }
  if (d.kind === 'offer') {
    return style === 'active'
      ? act(s, { type: 'RESOLVE_DECISION', optionId: 'accept', jobId: d.options[0].jobId })
      : act(s, { type: 'RESOLVE_DECISION', optionId: 'decline' })
  }
  if (style === 'passive') return act(s, { type: 'RESOLVE_DECISION', optionId: 'reemploy' })
  const independent = d.options.find((o) => o.id === 'independent' && o.available)
  return act(s, { type: 'RESOLVE_DECISION', optionId: independent ? 'independent' : 'retrain' })
}

function playToEnd(state: GameState, perTurn: (s: GameState) => GameState = (s) => s): GameState {
  let s = state
  while (!s.finished) s = advance(perTurn(decide(s, 'passive')))
  return s
}

/** Per-turn snapshot of everything that belongs to the world stream. */
function worldTrace(start: GameState, perTurn: (s: GameState) => GameState = (s) => s) {
  const trace: unknown[] = []
  let s = start
  while (!s.finished) {
    s = advance(perTurn(decide(s, 'passive')))
    trace.push({
      worldRng: s.worldRng,
      nation: s.world.nationId,
      economy: s.world.economy,
      prices: s.world.prices,
      activeEvents: s.world.activeEvents,
      trends: s.world.trends,
      shifts: s.world.shifts,
      towns: worldSeries(s).towns,
      // Follow-ups, rumors and personal news depend on the player's network and job, so they are excluded.
      news: s.news.filter((n) => ['omen', 'result', 'economy', 'trend', 'shift'].includes(n.kind)),
    })
  }
  return trace
}

/** An active strategy that touches every personal action: plan, side business, jobs, stocks, decisions. */
function activeStrategy(s: GameState): GameState {
  let next = decide(s, 'active')
  const side = next.player.skills.tech >= 3 ? 2 : 0
  next = act(next, {
    type: 'SET_PLAN',
    plan: { work: 5 - side + 2, study: 2, network: 1, side, shop: 0, studyFocus: next.age < 40 ? 'tech' : 'social' },
  })
  for (const jobId of ['rnd', 'planning', 'engineer', 'analyst', 'sales']) {
    const r = applyAction(next, { type: 'CHANGE_JOB', jobId })
    if (r.ok) {
      next = r.state
      break
    }
  }
  return act(next, { type: 'SET_PORTFOLIO', weights: { tech: 50, energy: 0, construction: 0, consumer: 0, cash: 50 } })
}

const seeds = Array.from({ length: 40 }, (_, i) => `seed-${i}`)

function seedIn(nation: NationId): string {
  return Array.from({ length: 200 }, (_, i) => `n-${i}`).find((x) => createGame(x).world.nationId === nation)!
}

/** A fresh game with fixed skills and no era in effect, for formula checks. */
function fixture(nation: NationId, patch: (s: GameState) => void = () => {}, land: LandId = 'town'): GameState {
  const s = structuredClone(createGame(seedIn(nation), seedIn(nation), { land }))
  s.world.trends = []
  s.world.shifts = []
  s.player.skills = { finance: 2, tech: 2, social: 2 }
  s.player.region = 'suburb' // all region multipliers 1
  s.player.pillars = { health: 50, purpose: 50, bonds: 40 } // no pillar effect on weights, work or promotion
  patch(s)
  return s
}

describe('ゲーム開始', () => {
  test('20歳・事務職・一般で、初期能力は6pt＋出生ボーナス、初期現金は出生どおり', () => {
    // rules §3.2: wealthy 2,500 / finance +1, middle 300 / tech +2, modest 50 / social +2
    const expected = {
      wealthy: { cash: 2500, skill: 'finance', bonus: 1 },
      middle: { cash: 300, skill: 'tech', bonus: 2 },
      modest: { cash: 50, skill: 'social', bonus: 2 },
    } as const
    for (const seed of seeds) {
      const s = createGame(seed)
      const e = expected[s.player.originId]
      expect(s.age).toBe(20)
      expect(s.player.jobId).toBe('clerk')
      expect(s.player.rank).toBe(0)
      expect(s.player.network).toBe(0)
      expect(s.player.cash).toBe(e.cash)
      const { finance, tech, social } = s.player.skills
      expect(finance + tech + social).toBe(6 + e.bonus)
      expect(Math.min(finance, tech, social)).toBeGreaterThanOrEqual(1)
      expect(s.player.skills[e.skill]).toBeGreaterThanOrEqual(1 + e.bonus)
      expect(ORIGINS[s.player.originId].initialCash).toBe(e.cash)
    }
  })

  test('初期の配分は仕事8・学習2で、学習対象は最も高い能力（同点は金融→技術→対人）', () => {
    for (const seed of seeds) {
      const s = createGame(seed)
      const { work, study, network, side, studyFocus } = s.player.plan
      expect([work, study, network, side]).toEqual([8, 2, 0, 0])
      const order = ['finance', 'tech', 'social'] as const
      const top = Math.max(...order.map((k) => s.player.skills[k]))
      expect(studyFocus).toBe(order.find((k) => s.player.skills[k] === top))
    }
  })

  test('開始時に必ず前兆ニュースが1件ある', () => {
    for (const seed of seeds) {
      const s = createGame(seed)
      expect(s.news.filter((n) => n.kind === 'omen')).toHaveLength(1)
      expect(s.world.activeEvents).toHaveLength(1)
    }
  })

  test('シードによって国家と出生が変わる', () => {
    const combos = new Set(
      seeds.map((seed) => {
        const s = createGame(seed)
        return `${s.world.nationId}/${s.player.originId}`
      }),
    )
    expect(combos.size).toBeGreaterThanOrEqual(6)
  })
})

describe('時間進行と収支（rules §5, §6, §8）', () => {
  test('20回の時間進行で80歳になり終了する', () => {
    let s = createGame('x')
    for (let i = 0; i < 20; i++) {
      expect(s.finished).toBe(false)
      s = advance(decide(s, 'passive'))
    }
    expect(s.age).toBe(80)
    expect(s.finished).toBe(true)
    expect(s.history).toHaveLength(21)
  })

  test('終了後の行動はすべて拒否される', () => {
    const s = playToEnd(createGame('x'))
    expect(errorCode(s, { type: 'ADVANCE_TIME' })).toBe('GAME_FINISHED')
    expect(errorCode(s, { type: 'SET_PORTFOLIO', weights: allIn('tech') })).toBe('GAME_FINISHED')
    expect(
      errorCode(s, { type: 'SET_PLAN', plan: { work: 10, study: 0, network: 0, side: 0, shop: 0, studyFocus: 'tech' } }),
    ).toBe('GAME_FINISHED')
  })

  test('給与と生活費は年額×3で計上され、現金は式どおりに動く', () => {
    const s = fixture('solania')
    const next = advance(s)
    const r = next.lastReport!
    // clerk: 250 + 10 × max skill (2) = 270; living 200 (solania ×1)
    expect(r.salary).toBe(270 * 3)
    expect(r.livingCost).toBe(200 * 3)
    expect(r.pension).toBe(0)
    expect(r.sideIncome).toBe(0)
    expect(next.player.cash).toBe(s.player.cash + r.salary + r.dividends - r.livingCost - r.interest)
  })

  test('給与は floor(基本年収×国家倍率×役職倍率×仕事時間/8)：ノヴァリアの事務職・営業0.9倍、エンジニア1.2倍', () => {
    const s = fixture('novaria', (x) => {
      x.player.skills = { finance: 2, tech: 5, social: 3 }
    })
    expect(annualSalary(s, 'clerk')).toBe(Math.floor(((250 + 10 * 5) * 9) / 10))
    expect(annualSalary(s, 'sales')).toBe(Math.floor(((180 + 45 * 3) * 9) / 10))
    expect(annualSalary(s, 'engineer')).toBe(Math.floor(((200 + 40 * 5) * 12) / 10))
    expect(annualSalary(s, 'analyst')).toBe(200 + 40 * 2)
    // Work 10 hours as a clerk: floor(300 × 0.9 × 10 / 8) = 337
    const busy = act(s, { type: 'SET_PLAN', plan: { work: 10, study: 0, network: 0, side: 0, shop: 0, studyFocus: 'tech' } })
    expect(advance(busy).lastReport!.salary).toBe(Math.floor((300 * 9 * 10) / (10 * 8)) * 3)
    // Work 0 hours: no salary
    const idle = act(s, { type: 'SET_PLAN', plan: { work: 0, study: 10, network: 0, side: 0, shop: 0, studyFocus: 'tech' } })
    expect(advance(idle).lastReport!.salary).toBe(0)
  })

  test('研究開発・経営企画は2つの能力を条件にし、式どおりの年収になる', () => {
    const s = fixture('solania', (x) => {
      x.player.skills = { finance: 5, tech: 6, social: 5 }
    })
    expect(annualSalary(s, 'rnd')).toBe(280 + 30 * 6 + 15 * 5)
    expect(annualSalary(s, 'planning')).toBe(260 + 25 * 5 + 25 * 5)
    const weak = fixture('solania', (x) => {
      x.player.skills = { finance: 2, tech: 9, social: 9 }
    })
    expect(errorCode(weak, { type: 'CHANGE_JOB', jobId: 'rnd' })).toBe('JOB_REQUIREMENT_NOT_MET')
    expect(errorCode(weak, { type: 'CHANGE_JOB', jobId: 'planning' })).toBe('JOB_REQUIREMENT_NOT_MET')
  })

  test('配当は価格更新前の株価 × 保有数 × 配当利回りを切り捨てで受け取る', () => {
    const s = fixture('solania', (x) => {
      x.player.holdings.energy = 7
      x.player.holdings.tech = 3
    })
    // energy 4%: floor(7*100*0.04)=28, tech 1%: floor(3*100*0.01)=3
    expect(advance(s).lastReport!.dividends).toBe(31)
  })

  test('65歳以上は給与の代わりに年金を受け取り、転職できない', () => {
    let s = createGame('retire')
    while (s.age < 65) s = advance(decide(s, 'passive'))
    expect(errorCode(s, { type: 'CHANGE_JOB', jobId: 'engineer' })).toBe('RETIRED')
    s = structuredClone(s)
    s.world.shifts = []
    s.world.trends = []
    const next = advance(s)
    expect(next.lastReport!.salary).toBe(0)
    expect(next.lastReport!.pension).toBe(90 * 3)
  })

  test('マイナス残高には10%の利息がつく', () => {
    const s = fixture('solania', (x) => {
      x.player.cash = -10000
    })
    const r = advance(s).lastReport!
    const afterCosts = -10000 + r.salary + r.sideIncome + r.dividends - r.livingCost
    expect(r.interest).toBe(Math.floor(-afterCosts / 10))
  })
})

describe('持ち時間の配分（rules §4.0, §11）', () => {
  const s = fixture('solania')
  const plan = (p: Partial<{ work: number; study: number; network: number; side: number; studyFocus: string }>) => ({
    type: 'SET_PLAN' as const,
    plan: { work: 8, study: 2, network: 0, side: 0, shop: 0, studyFocus: 'tech', ...p },
  })

  test('合計が10でない・負・小数・存在しない能力は拒否され、状態は変わらない', () => {
    const before = structuredClone(s)
    expect(errorCode(s, plan({ work: 9 }))).toBe('INVALID_PLAN')
    expect(errorCode(s, plan({ work: 7 }))).toBe('INVALID_PLAN')
    expect(errorCode(s, plan({ work: 9, study: -1, network: 2 }))).toBe('INVALID_PLAN')
    expect(errorCode(s, plan({ work: 7.5, study: 2.5 }))).toBe('INVALID_PLAN')
    expect(errorCode(s, plan({ studyFocus: 'luck' }))).toBe('UNKNOWN_SKILL')
    expect(s).toEqual(before)
  })

  test('技術3未満で副業に時間を割くと SIDE_LOCKED', () => {
    expect(errorCode(s, plan({ work: 6, side: 2 }))).toBe('SIDE_LOCKED')
    const techy = fixture('solania', (x) => {
      x.player.skills.tech = 3
    })
    expect(errorCode(techy, plan({ work: 6, side: 2 }))).toBeNull()
  })

  test('配分は次のターン以降も引き継がれる', () => {
    let x = act(s, plan({ work: 4, study: 3, network: 3 }))
    x = advance(advance(x))
    expect(x.player.plan).toEqual({ work: 4, study: 3, network: 3, side: 0, shop: 0, studyFocus: 'tech' })
  })

  test('TRAIN_SKILL は廃止され DEPRECATED を返す', () => {
    expect(errorCode(s, { type: 'TRAIN_SKILL', skillId: 'tech' })).toBe('DEPRECATED')
  })
})

describe('学習・人脈・副業（rules §4.2, §4.3, §5.3）', () => {
  test('学習時間が経験値になり、今の値に達すると+1して余りを持ち越す（複数段もある）', () => {
    const s = fixture('solania', (x) => {
      x.player.skills.tech = 2
      x.player.plan = { work: 0, study: 10, network: 0, side: 0, shop: 0, studyFocus: 'tech' }
    })
    // 2→3 needs 2, 3→4 needs 3, 4→5 needs 4 (total 9), 5→6 needs 5: 1 left over
    const next = advance(s)
    expect(next.player.skills.tech).toBe(5)
    expect(next.player.studyXp.tech).toBe(1)
    expect(next.lastReport!.skillUps).toEqual(['tech', 'tech', 'tech'])
  })

  test('能力は10が上限で、10に達した能力の経験値は捨てる', () => {
    const s = fixture('solania', (x) => {
      x.player.skills.social = 9
      x.player.studyXp.social = 17
      x.player.plan = { work: 0, study: 10, network: 0, side: 0, shop: 0, studyFocus: 'social' }
    })
    const next = advance(s)
    expect(next.player.skills.social).toBe(10)
    expect(next.player.studyXp.social).toBe(0)
  })

  test('人脈 = min(100, floor(人脈×0.9) + floor(人脈時間×(5+0.5×対人)))', () => {
    const s = fixture('solania', (x) => {
      x.player.network = 55
      x.player.skills.social = 3
      x.player.plan = { work: 7, study: 0, network: 3, side: 0, shop: 0, studyFocus: 'social' }
    })
    // floor(49.5)=49 + floor(3×6.5)=19 → 68
    expect(advance(s).player.network).toBe(68)
    const full = structuredClone(s)
    full.player.network = 100
    full.player.skills.social = 10
    full.player.plan = { work: 0, study: 0, network: 10, side: 0, shop: 0, studyFocus: 'social' }
    expect(advance(full).player.network).toBe(100)
    const idle = structuredClone(s)
    idle.player.plan = { work: 10, study: 0, network: 0, side: 0, shop: 0, studyFocus: 'social' }
    expect(advance(idle).player.network).toBe(Math.floor((55 * 9) / 10))
  })

  test('副業の年収 = floor(副業時間×(10+6×技術))、3年分が入る', () => {
    const s = fixture('solania', (x) => {
      x.player.skills.tech = 4
      x.player.plan = { work: 6, study: 0, network: 0, side: 4, shop: 0, studyFocus: 'tech' }
    })
    expect(advance(s).lastReport!.sideIncome).toBe(Math.floor(4 * (10 + 6 * 4)) * 3)
  })

  test('独立中は仕事時間も副業として数え、副業倍率が1.5倍（65歳以上は倍率も仕事時間もなし）', () => {
    const s = fixture('solania', (x) => {
      x.player.skills.tech = 5
      x.player.jobId = 'independent'
      x.player.plan = { work: 8, study: 0, network: 0, side: 2, shop: 0, studyFocus: 'tech' }
    })
    const r = advance(s).lastReport!
    expect(r.salary).toBe(0)
    expect(r.sideIncome).toBe(Math.floor((10 * (10 + 6 * 5) * 15) / 10) * 3)
    const old = structuredClone(s)
    old.age = 65
    old.player.plan = { work: 0, study: 0, network: 0, side: 10, shop: 0, studyFocus: 'tech' }
    expect(advance(old).lastReport!.sideIncome).toBe(10 * (10 + 6 * 5) * 3)
    const oldWork = structuredClone(old)
    oldWork.player.plan = { work: 10, study: 0, network: 0, side: 0, shop: 0, studyFocus: 'tech' }
    expect(advance(oldWork).lastReport!.sideIncome).toBe(0)
  })
})

describe('役職（rules §5.2）', () => {
  test('累計仕事時間が閾値に達すると昇進し、1ターンに1段まで', () => {
    const s = fixture('solania', (x) => {
      x.player.careerPoints = 20
    })
    const next = advance(s)
    expect(next.player.careerPoints).toBe(28)
    expect(next.player.rank).toBe(1)
    expect(next.lastReport!.promotedTo).toBe(1)
    const lots = fixture('solania', (x) => {
      x.player.careerPoints = 200
      x.player.skills.social = 10
    })
    expect(advance(lots).player.rank).toBe(1)
  })

  test('課長には対人4以上、部長には対人6以上が要る', () => {
    const s = fixture('solania', (x) => {
      x.player.rank = 1
      x.player.careerPoints = 60
      x.player.skills.social = 3
    })
    expect(advance(s).player.rank).toBe(1)
    const social = structuredClone(s)
    social.player.skills.social = 4
    expect(advance(social).player.rank).toBe(2)
    const top = fixture('solania', (x) => {
      x.player.rank = 2
      x.player.careerPoints = 95
      x.player.skills.social = 5
    })
    expect(advance(top).player.rank).toBe(2)
  })

  test('役職倍率が年収に掛かり、転職すると1段下がって累計は0に戻る', () => {
    const s = fixture('solania', (x) => {
      x.player.skills = { finance: 1, tech: 4, social: 3 }
      x.player.rank = 2
      x.player.careerPoints = 60
    })
    // Integer arithmetic for the expected values (RANKS: 主任 1.15, 課長 1.35)
    expect(RANKS[2].salaryMultiplier).toBe(1.35)
    expect(annualSalary(s, 'clerk')).toBe(Math.floor(((250 + 10 * 4) * 135) / 100))
    expect(annualSalary(s, 'engineer')).toBe(Math.floor(((200 + 40 * 4) * 115) / 100))
    const moved = act(s, { type: 'CHANGE_JOB', jobId: 'engineer' })
    expect(moved.player.rank).toBe(1)
    expect(moved.player.careerPoints).toBe(0)
  })

  test('65歳以上は昇進しない', () => {
    const s = fixture('solania', (x) => {
      x.age = 65
      x.player.careerPoints = 23
    })
    expect(advance(s).player.rank).toBe(0)
  })
})

describe('売買と手数料（rules §7.1）', () => {
  test('手数料 = floor(代金 × max(0, 1% − 0.1%×金融))：運用方針の売買にかかる', () => {
    const f0 = fixture('solania', (x) => {
      x.player.skills.finance = 0
      x.player.cash = 1000
      x.player.holdings.consumer = 3
    })
    const p = f0.world.prices.consumer
    const sold = act(f0, { type: 'SET_PORTFOLIO', weights: allIn('cash') })
    expect(sold.player.cash).toBe(1000 + 3 * p - Math.floor((3 * p) / 100))
    const f10 = fixture('solania', (x) => {
      x.player.skills.finance = 10
      x.player.cash = 1000
      x.player.holdings.tech = 5
    })
    expect(act(f10, { type: 'SET_PORTFOLIO', weights: allIn('cash') }).player.cash).toBe(1000 + 5 * f10.world.prices.tech)
  })

  test('同じ価格で買って売り戻しても現金は増えない', () => {
    for (let finance = 0; finance <= 10; finance++) {
      for (const cash of [3000, 5000, 7777]) {
        const x = fixture('solania', (y) => {
          y.player.skills.finance = finance
          y.player.cash = cash
        })
        const bought = act(x, { type: 'SET_PORTFOLIO', weights: allIn('energy') })
        expect(bought.player.holdings.energy).toBeGreaterThan(0)
        const back = act(bought, { type: 'SET_PORTFOLIO', weights: allIn('cash') })
        expect(back.player.cash).toBeLessThanOrEqual(cash)
      }
    }
  })

  test('1株ずつの売買（BUY_STOCK・SELL_STOCK）は廃止され DEPRECATED を返す（rules §18.3）', () => {
    const s = fixture('solania', (x) => {
      x.player.cash = 10000
      x.player.holdings.tech = 5
    })
    expect(errorCode(s, { type: 'BUY_STOCK', industryId: 'tech', quantity: 1 })).toBe('DEPRECATED')
    expect(errorCode(s, { type: 'SELL_STOCK', industryId: 'tech', quantity: 1 })).toBe('DEPRECATED')
  })
})

describe('転職（rules §11）', () => {
  test('条件未達・1ターン2回目・存在しない職・状態としての職は拒否', () => {
    const s = fixture('solania', (x) => {
      x.player.skills = { finance: 4, tech: 4, social: 1 }
    })
    const weak = fixture('solania', (x) => {
      x.player.skills = { finance: 1, tech: 3, social: 3 }
    })
    expect(errorCode(weak, { type: 'CHANGE_JOB', jobId: 'engineer' })).toBe('JOB_REQUIREMENT_NOT_MET')
    const changed = act(s, { type: 'CHANGE_JOB', jobId: 'engineer' })
    expect(changed.player.jobId).toBe('engineer')
    expect(errorCode(changed, { type: 'CHANGE_JOB', jobId: 'analyst' })).toBe('ALREADY_CHANGED_JOB')
    expect(errorCode(s, { type: 'CHANGE_JOB', jobId: 'pilot' })).toBe('UNKNOWN_JOB')
    expect(errorCode(s, { type: 'CHANGE_JOB', jobId: 'independent' })).toBe('UNKNOWN_JOB')
    expect(errorCode(s, { type: 'CHANGE_JOB', jobId: 'unemployed' })).toBe('UNKNOWN_JOB')
    expect(Object.keys(JOBS)).toContain('engineer')
  })

  test('拒否された行動は状態を変えない', () => {
    const s = fixture('solania')
    const before = structuredClone(s)
    applyAction(s, { type: 'SET_PORTFOLIO', weights: { ...allIn('tech'), cash: 10 } })
    applyAction(s, { type: 'CHANGE_JOB', jobId: 'rnd' })
    applyAction(s, { type: 'SET_PLAN', plan: { work: 1, study: 1, network: 1, side: 1, shop: 0, studyFocus: 'tech' } })
    expect(s).toEqual(before)
  })
})

describe('時代の流れ（rules §9.1）', () => {
  test('重なると成長率は足し、年収倍率は掛け、失業リスクは最大値', () => {
    const s = fixture('solania', (x) => {
      x.world.trends = [
        { trendId: 'financial_slump', turnsLeft: 2, startAge: 20 },
        { trendId: 'housing_slump', turnsLeft: 2, startAge: 20 },
      ]
    })
    const fx = eraEffects(s)
    expect(fx.industryGrowth.construction).toBeCloseTo(-0.02 - 0.04, 10)
    expect(fx.industryGrowth.tech).toBeCloseTo(-0.02, 10)
    expect(fx.salaryMultiplier.sales).toBeCloseTo(0.9, 10)
    expect(fx.salaryMultiplier.planning).toBeCloseTo(0.9, 10)
    // planning: financial slump 10%, housing slump 6% → max 10%
    expect(fx.layoffRisk.planning).toBeCloseTo(0.1, 10)
    expect(fx.layoffRisk.sales).toBeCloseTo(0.12, 10)
  })

  test('感染症の流行中は営業の年収×0.7・生活費×0.9・副業×1.2で、「時代の影響」は時代なしとの差額', () => {
    const s = fixture('solania', (x) => {
      x.player.skills = { finance: 1, tech: 3, social: 4 }
      x.player.jobId = 'sales'
      x.player.plan = { work: 8, study: 0, network: 0, side: 2, shop: 0, studyFocus: 'tech' }
      x.world.trends = [{ trendId: 'pandemic_wave', turnsLeft: 2, startAge: 20 }]
    })
    const r = advance(s).lastReport!
    const salary = Math.floor(((180 + 45 * 4) * 7) / 10)
    const side = Math.floor((2 * (10 + 6 * 3) * 12) / 10)
    const living = Math.floor((200 * 9) / 10)
    expect(r.salary).toBe(salary * 3)
    expect(r.sideIncome).toBe(side * 3)
    expect(r.livingCost).toBe(living * 3)
    const noEra = { salary: 180 + 45 * 4, side: 2 * (10 + 6 * 3), living: 200 }
    expect(r.eraImpact.salary).toBe((salary - noEra.salary) * 3)
    expect(r.eraImpact.side).toBe((side - noEra.side) * 3)
    expect(r.eraImpact.living).toBe((living - noEra.living) * 3)
    expect(r.eraImpact.total).toBe(r.eraImpact.salary + r.eraImpact.side - r.eraImpact.living)
  })

  test('時代の倍率がすべて1なら「時代の影響」は0', () => {
    const r = advance(fixture('solania')).lastReport!
    expect(r.eraImpact).toEqual({ salary: 0, side: 0, pension: 0, living: 0, total: 0 })
  })

  test('感染症の流行が終わると、同じ時間進行で反動の消費ブームが1ターン始まる', () => {
    const s = fixture('solania', (x) => {
      x.world.trends = [{ trendId: 'pandemic_wave', turnsLeft: 1, startAge: 17 }]
      x.eras = [{ kind: 'trend', id: 'pandemic_wave', startAge: 17, endAge: null, stage: 1, jobIds: [], impact: 0 }]
    })
    const a = advance(s)
    expect(a.world.trends).toEqual([{ trendId: 'rebound_boom', turnsLeft: 1, startAge: 23 }])
    expect(a.news.some((n) => n.kind === 'trend' && n.trendId === 'pandemic_wave')).toBe(true)
    expect(a.news.some((n) => n.kind === 'trend' && n.trendId === 'rebound_boom')).toBe(true)
    expect(a.eras.find((e) => e.id === 'pandemic_wave')!.endAge).toBe(23)
    const b = advance(decide(a, 'passive'))
    expect(b.world.trends).toEqual([])
  })

  test('イベント結果で始まった流れは、表のターン数だけ続いて終わる', () => {
    let found = 0
    for (let i = 0; i < 200 && found < 10; i++) {
      let s = createGame(`trend-${i}`)
      while (!s.finished) {
        s = advance(decide(s, 'passive'))
        for (const n of s.news.filter((x) => x.kind === 'trend' && x.text.endsWith('始まった'))) {
          const t = s.world.trends.find((x) => x.trendId === n.trendId)!
          expect(t.startAge).toBeLessThanOrEqual(s.age)
          found++
        }
      }
      for (const e of s.eras.filter((x) => x.kind === 'trend' && x.endAge !== null)) {
        expect(e.endAge! - e.startAge).toBeGreaterThan(0)
      }
    }
    expect(found).toBeGreaterThanOrEqual(10)
  })
})

describe('時代の転換（life-shock §7.2）', () => {
  test('AIの普及は2ターンごとに段階が進み、進む1ターン前に予告が出て、段階は戻らない', () => {
    let s = fixture('solania', (x) => {
      x.world.shifts = [{ shiftId: 'ai_spread', stage: 1, turnsToNext: 2, startAge: 20 }]
    })
    s = advance(s)
    expect(s.world.shifts[0].stage).toBe(1)
    expect(s.news.some((n) => n.kind === 'shift')).toBe(true)
    s = advance(decide(s, 'passive'))
    expect(s.world.shifts[0].stage).toBe(2)
    s = advance(decide(s, 'passive'))
    s = advance(decide(s, 'passive'))
    expect(s.world.shifts[0].stage).toBe(3)
    expect(s.world.shifts[0].turnsToNext).toBeNull()
    s = playToEnd(s)
    expect(s.world.shifts[0].stage).toBe(3)
  })

  test('第3段階では事務職の年収×0.4・失業リスク50%、少子高齢化で年金×0.8', () => {
    const s = fixture('solania', (x) => {
      x.world.shifts = [
        { shiftId: 'ai_spread', stage: 3, turnsToNext: null, startAge: 20 },
        { shiftId: 'aging', stage: 1, turnsToNext: null, startAge: 20 },
      ]
    })
    const fx = eraEffects(s)
    expect(fx.salaryMultiplier.clerk).toBeCloseTo(0.4, 10)
    expect(fx.layoffRisk.clerk).toBeCloseTo(0.5, 10)
    expect(fx.pensionMultiplier).toBeCloseTo(0.8, 10)
    expect(annualSalary(s, 'clerk')).toBe(Math.floor((270 * 4) / 10))
    const old = structuredClone(s)
    old.age = 65
    expect(advance(old).lastReport!.pension).toBe(Math.floor((90 * 8) / 10) * 3)
  })

  test('時代の転換が始まった後、そのきっかけのイベントは前兆に出ない', () => {
    let started = 0
    for (let i = 0; i < 300; i++) {
      const s = playToEnd(createGame(`shift-${i}`))
      for (const e of s.eras.filter((x) => x.kind === 'shift')) {
        started++
        const trigger = e.id === 'ai_spread' ? 'ai_boom' : 'aging_society'
        expect(s.world.omenHistory.filter((h) => h.eventId === trigger && h.age >= e.startAge)).toEqual([])
        expect(s.eras.filter((x) => x.id === e.id)).toHaveLength(1)
      }
    }
    expect(started).toBeGreaterThan(30)
  })
})

describe('個人イベント（rules §10.3）', () => {
  /** A clerk in the last AI stage (layoff risk 50%) who gets laid off on the first advance. */
  function laidOff(patch: (s: GameState) => void = () => {}): GameState {
    for (let i = 0; i < 100; i++) {
      const s = structuredClone(createGame(`lay-${i}`))
      s.world.trends = []
      s.world.shifts = [{ shiftId: 'ai_spread', stage: 3, turnsToNext: null, startAge: 20 }]
      patch(s)
      const next = advance(s)
      if (next.player.decision?.kind === 'layoff') return next
    }
    throw new Error('no layoff found')
  }

  test('失業すると無職になり、選ぶまで時間進行と転職は拒否される', () => {
    const s = laidOff()
    expect(s.player.jobId).toBe('unemployed')
    expect(s.player.decision!.jobId).toBe('clerk')
    expect(s.news.some((n) => n.kind === 'personal')).toBe(true)
    expect(errorCode(s, { type: 'ADVANCE_TIME' })).toBe('DECISION_PENDING')
    expect(errorCode(s, { type: 'CHANGE_JOB', jobId: 'clerk' })).toBe('DECISION_PENDING')
    expect(errorCode(s, { type: 'RESOLVE_DECISION', optionId: 'fly' })).toBe('UNKNOWN_OPTION')
  })

  test('事務職で再就職：一般・累計0から', () => {
    const s = act(laidOff(), { type: 'RESOLVE_DECISION', optionId: 'reemploy' })
    expect([s.player.jobId, s.player.rank, s.player.careerPoints]).toEqual(['clerk', 0, 0])
    expect(s.player.decision).toBeNull()
  })

  test('学び直し：次の1ターンは無給・経験値2倍・転職不可、終わると事務職・一般', () => {
    const s = act(laidOff(), { type: 'RESOLVE_DECISION', optionId: 'retrain' })
    expect(errorCode(s, { type: 'CHANGE_JOB', jobId: 'clerk' })).toBe('RETRAINING')
    const planned = structuredClone(
      act(s, { type: 'SET_PLAN', plan: { work: 8, study: 2, network: 0, side: 0, shop: 0, studyFocus: 'finance' } }),
    )
    planned.player.skills.finance = 5
    planned.player.studyXp.finance = 0
    const next = advance(planned)
    // No salary even with 8 work hours; 2 study hours count as 4 XP (5→6 needs 10, so no level-up)
    expect(next.lastReport!.salary).toBe(0)
    expect(next.player.skills.finance).toBe(5)
    expect(next.player.studyXp.finance).toBe(4)
    // Retraining ends with the time advance: clerk, entry rank, no pending event during retraining
    expect([next.player.jobId, next.player.rank, next.player.careerPoints]).toEqual(['clerk', 0, 0])
    expect(next.player.retraining).toBe(false)
    // Life events (rules §15.7) may still happen; layoffs and offers may not.
    expect(['layoff', 'offer']).not.toContain(next.player.decision?.kind)
  })

  test('独立は技術5以上でだけ選べる', () => {
    const low = laidOff((s) => {
      s.player.skills.tech = 4
    })
    expect(errorCode(low, { type: 'RESOLVE_DECISION', optionId: 'independent' })).toBe('OPTION_UNAVAILABLE')
    const high = laidOff((s) => {
      s.player.skills.tech = 5
    })
    const s = act(high, { type: 'RESOLVE_DECISION', optionId: 'independent' })
    expect(s.player.jobId).toBe('independent')
    expect(s.player.rank).toBe(0)
  })

  test('引き抜き：受けると選んだ職に役職を保って移り、累計はその役職の閾値になる', () => {
    let offered: GameState | null = null
    for (let i = 0; i < 200 && !offered; i++) {
      const s = structuredClone(createGame(`offer-${i}`))
      s.world.trends = []
      s.world.shifts = []
      s.player.skills = { finance: 5, tech: 6, social: 5 }
      s.player.network = 100
      s.player.rank = 1
      s.player.careerPoints = 30
      s.player.plan = { work: 0, study: 0, network: 10, side: 0, shop: 0, studyFocus: 'social' }
      const next = advance(s)
      if (next.player.decision?.kind === 'offer') offered = next
    }
    expect(offered).not.toBeNull()
    const o = offered!
    const jobs = o.player.decision!.options.filter((x) => x.id === 'accept').map((x) => x.jobId)
    expect(jobs).not.toContain('clerk')
    expect(jobs.length).toBeGreaterThan(1)
    expect(errorCode(o, { type: 'RESOLVE_DECISION', optionId: 'accept' })).toBe('UNKNOWN_OPTION')
    expect(errorCode(o, { type: 'RESOLVE_DECISION', optionId: 'accept', jobId: 'clerk' })).toBe('UNKNOWN_OPTION')
    const moved = act(o, { type: 'RESOLVE_DECISION', optionId: 'accept', jobId: 'planning' })
    expect(moved.player.jobId).toBe('planning')
    expect(moved.player.rank).toBe(o.player.rank)
    expect(moved.player.careerPoints).toBe(RANKS[o.player.rank].careerPoints)
    const stayed = act(o, { type: 'RESOLVE_DECISION', optionId: 'decline' })
    expect(stayed.player.jobId).toBe(o.player.jobId)
  })

  test('引き抜きの確率は人脈/400（人脈100で約25%）、人脈0なら来ない', () => {
    const rate = (network: number) => {
      let offers = 0
      const n = 600
      for (let i = 0; i < n; i++) {
        const s = structuredClone(createGame(`rate-${i}`))
        s.world.trends = []
        s.world.shifts = []
        s.player.skills = { finance: 5, tech: 5, social: 1 }
        s.player.network = network
        // Keep the network where it is: network hours offset the 10% decay only at 100 with social 10
        s.player.skills.social = 10
        s.player.plan = { work: 10 - (network ? 10 : 0), study: 0, network: network ? 10 : 0, side: 0, shop: 0, studyFocus: 'tech' }
        if (advance(s).player.decision?.kind === 'offer') offers++
      }
      return offers / n
    }
    expect(rate(0)).toBe(0)
    expect(Math.abs(rate(100) - 0.25)).toBeLessThan(0.05)
  })

  test('65歳以上では失業・引き抜きは起きない', () => {
    for (let i = 0; i < 60; i++) {
      const s = structuredClone(createGame(`old-${i}`))
      s.age = 62
      s.world.shifts = [{ shiftId: 'ai_spread', stage: 3, turnsToNext: null, startAge: 20 }]
      s.player.network = 100
      expect(['layoff', 'offer']).not.toContain(advance(s).player.decision?.kind)
    }
  })
})

describe('手掛かり・噂・市場の見方（rules §10.1）', () => {
  test('続報はリード2のイベントだけに出て、文面はいずれかの結果の手掛かり', () => {
    for (const seed of seeds) {
      let s = createGame(seed)
      while (!s.finished) {
        s = advance(decide(s, 'passive'))
        for (const n of s.news.filter((x) => x.kind === 'followup')) {
          const def = EVENTS[n.eventId!]
          expect(def.lead).toBe(2)
          expect(def.outcomes.map((o) => o.clue)).toContain(n.text)
          expect(pendingEvents(s).find((p) => p.eventId === n.eventId)?.clue).toBe(n.text)
        }
      }
    }
  })

  /** Share of clues pointing at the real outcome, with the network held at a fixed value. */
  function clueHitRate(network: number): { rate: number; total: number } {
    let hits = 0
    let total = 0
    for (let i = 0; i < 300; i++) {
      let s = createGame(`clue-${i}`)
      while (!s.finished) {
        s = structuredClone(decide(s, 'passive'))
        s.player.network = network
        s.player.skills.social = 10
        s.player.plan = { work: 10 - (network ? 10 : 0), study: 0, network: network ? 10 : 0, side: 0, shop: 0, studyFocus: 'social' }
        s = advance(s)
        for (const c of s.player.clues) {
          const a = s.world.activeEvents.find((x) => x.eventId === c.eventId && x.omenAge === c.omenAge)!
          total++
          if (c.outcomeIndex === a.outcomeIndex) hits++
        }
      }
    }
    return { rate: hits / total, total }
  }

  test('手掛かりの精度は 0.75 + 0.20×人脈/100（人脈0で約75%、100で約95%）', () => {
    const low = clueHitRate(0)
    expect(low.total).toBeGreaterThan(400)
    expect(Math.abs(low.rate - 0.75)).toBeLessThan(0.05)
    const high = clueHitRate(100)
    expect(Math.abs(high.rate - 0.95)).toBeLessThan(0.03)
  })

  test('人脈20以上なら、リード1の前兆と同時に噂が出る。20未満なら出ない', () => {
    let rumors = 0
    for (const seed of seeds) {
      for (const network of [0, 100]) {
        let s = createGame(seed)
        while (!s.finished) {
          s = structuredClone(decide(s, 'passive'))
          s.player.network = network
          s.player.skills.social = 10
          s.player.plan = { work: network ? 0 : 10, study: 0, network: network ? 10 : 0, side: 0, shop: 0, studyFocus: 'social' }
          s = advance(s)
          const lead1 = s.news.filter((n) => n.kind === 'omen' && EVENTS[n.eventId!].lead === 1)
          const rumor = s.news.filter((n) => n.kind === 'rumor')
          expect(rumor.length).toBe(network ? lead1.length : 0)
          for (const r of rumor) {
            expect(pendingEvents(s).find((p) => p.eventId === r.eventId)?.clueSource).toBe('rumor')
            rumors++
          }
        }
      }
    }
    expect(rumors).toBeGreaterThan(10)
  })

  test('金融5以上なら市場の見方（確率の高い方の結果）が出て、同率なら割れている', () => {
    const s = fixture('solania', (x) => {
      x.player.skills.finance = 5
      x.world.activeEvents = [
        { eventId: 'housing_heat', omenAge: 20, leadRemaining: 2, outcomeIndex: 0, clueRoll: 0.5 },
        { eventId: 'trade_dispute', omenAge: 20, leadRemaining: 1, outcomeIndex: 1, clueRoll: 0.5 },
      ]
    })
    const views = pendingEvents(s).map((p) => p.marketView)
    expect(views).toEqual([{ outcomeText: 'バブル崩壊' }, { outcomeText: null }])
    const low = structuredClone(s)
    low.player.skills.finance = 4
    expect(pendingEvents(low).map((p) => p.marketView)).toEqual([null, null])
  })

  test('公開前の結果と手掛かり用の乱数は、画面に出すデータに含まれない', () => {
    for (const seed of seeds) {
      let s = createGame(seed)
      while (!s.finished) {
        // marketView is excluded: it comes from the published odds, not the hidden outcome (checked separately)
        const pending = pendingEvents(s).map((p) => ({ ...p, marketView: null }))
        const visible = JSON.stringify([s.news, pending, currentEras(s)])
        for (const a of s.world.activeEvents) {
          for (const o of EVENTS[a.eventId].outcomes) expect(visible).not.toContain(o.text)
        }
        for (const p of pendingEvents(s)) {
          expect(Object.keys(p)).not.toContain('outcomeIndex')
          expect(Object.keys(p)).not.toContain('clueRoll')
        }
        s = advance(decide(s, 'passive'))
      }
    }
  })
})

describe('不変条件（rules §13）', () => {
  test('株価は1以上の整数。現金・保有・人脈・経験値は整数、範囲内。配分は合計10', () => {
    for (const seed of seeds) {
      let s = createGame(seed)
      while (!s.finished) {
        s = advance(activeStrategy(s))
        for (const id of INDUSTRY_IDS) {
          expect(Number.isInteger(s.world.prices[id])).toBe(true)
          expect(s.world.prices[id]).toBeGreaterThanOrEqual(1)
          expect(Number.isInteger(s.player.holdings[id])).toBe(true)
          expect(s.player.holdings[id]).toBeGreaterThanOrEqual(0)
        }
        const p = s.player
        expect(Number.isInteger(p.cash)).toBe(true)
        expect(Number.isFinite(netWorth(s))).toBe(true)
        expect(Number.isInteger(p.network)).toBe(true)
        expect(p.network).toBeGreaterThanOrEqual(0)
        expect(p.network).toBeLessThanOrEqual(100)
        expect(p.rank).toBeGreaterThanOrEqual(0)
        expect(p.rank).toBeLessThanOrEqual(3)
        for (const k of ['finance', 'tech', 'social'] as const) {
          expect(p.skills[k]).toBeGreaterThanOrEqual(0)
          expect(p.skills[k]).toBeLessThanOrEqual(10)
          expect(Number.isInteger(p.studyXp[k])).toBe(true)
        }
        expect(p.plan.work + p.plan.study + p.plan.network + p.plan.side).toBe(10)
        const r = s.lastReport!
        for (const v of [r.salary, r.pension, r.sideIncome, r.dividends, r.livingCost, r.interest, r.holdingsPnl, r.eraImpact.total]) {
          expect(Number.isInteger(v)).toBe(true)
        }
      }
      for (const e of s.eras) expect(Number.isInteger(e.impact)).toBe(true)
    }
  })

  test('同一シード・同一行動列なら同一の最終状態', () => {
    const a = playToEnd(createGame('same'), activeStrategy)
    const b = playToEnd(createGame('same'), activeStrategy)
    expect(a).toEqual(b)
  })

  test('個人の行動の有無で、世界（イベント・時代・株価・景気）の系列が毎ターン変わらない', () => {
    for (const seed of seeds.slice(0, 15)) {
      expect(worldTrace(createGame(seed), activeStrategy)).toEqual(worldTrace(createGame(seed)))
    }
  })

  test('世界シードを固定し個人シードだけ変えると、世界の系列は変わらず出生は変わる', () => {
    const base = worldTrace(createGame('world-1', 'me-0'))
    const origins = new Set<string>()
    for (let i = 1; i <= 12; i++) {
      origins.add(createGame('world-1', `me-${i}`).player.originId)
      expect(worldTrace(createGame('world-1', `me-${i}`), activeStrategy)).toEqual(base)
    }
    expect(origins.size).toBeGreaterThan(1)
  })

  test('進行中のイベントは最大2件で、リードが残りの時間進行を超える前兆は出ない', () => {
    for (const seed of seeds) {
      let s = createGame(seed)
      while (!s.finished) {
        s = advance(decide(s, 'passive'))
        expect(s.world.activeEvents.length).toBeLessThanOrEqual(2)
      }
      for (const h of s.world.omenHistory) expect(h.age + EVENTS[h.eventId].lead * 3).toBeLessThanOrEqual(80)
    }
  })

  test('全イベントの結果確率の合計は1で、20種（町の出来事6つを含む）すべてが実際に出現する', () => {
    for (const def of Object.values(EVENTS)) {
      expect(def.outcomes.reduce((t, o) => t + o.probability, 0)).toBeCloseTo(1, 10)
    }
    const seen = new Set<string>()
    for (let i = 0; i < 300; i++) for (const h of playToEnd(createGame(`all-${i}`)).world.omenHistory) seen.add(h.eventId)
    expect(seen.size).toBe(Object.keys(EVENTS).length)
    expect(seen.size).toBe(20)
  })

  test('結果の出現率は表の確率どおり（手掛かりの導入で偏らない）', () => {
    let crash = 0
    let n = 0
    for (let i = 0; i < 1200; i++) {
      for (const r of playToEnd(createGame(`dist-${i}`)).eventRecords) {
        if (r.eventId !== 'housing_heat') continue
        n++
        if (r.outcomeText === 'バブル崩壊') crash++
      }
    }
    expect(n).toBeGreaterThan(600)
    expect(Math.abs(crash / n - 0.6)).toBeLessThan(0.07)
  })
})

describe('前兆のタイミング（rules §8, §10）', () => {
  test('結末の「◯年前」は前兆を見た年齢から数え、リード1なら3年・リード2なら6年', () => {
    for (const seed of seeds) {
      let s = createGame(seed)
      while (!s.finished) {
        const leads = new Map(s.world.activeEvents.map((a) => [a.eventId, a.leadRemaining]))
        s = advance(decide(s, 'passive'))
        for (const n of s.news.filter((x) => x.kind === 'result')) {
          expect(s.history.some((h) => h.age === s.age - n.yearsAgo!)).toBe(true)
          expect(leads.get(n.eventId!)).toBe(1)
          expect(n.yearsAgo).toBe(EVENTS[n.eventId!].lead * 3)
        }
      }
    }
  })

  test('時間進行中に出た前兆の年齢は、進行後の年齢（プレイヤーが見た年齢）になる', () => {
    for (const seed of seeds) {
      let s = createGame(seed)
      while (!s.finished) {
        s = advance(decide(s, 'passive'))
        for (const omen of s.news.filter((n) => n.kind === 'omen')) {
          expect(s.world.activeEvents.find((a) => a.eventId === omen.eventId)!.omenAge).toBe(s.age)
        }
      }
    }
  })

  test('同じイベントの前兆は、前回の前兆から9年以内には再び出ない', () => {
    for (const seed of seeds) {
      const lastSeen = new Map<string, number>()
      for (const h of playToEnd(createGame(seed)).world.omenHistory) {
        const prev = lastSeen.get(h.eventId)
        if (prev !== undefined) expect(h.age - prev).toBeGreaterThan(9)
        lastSeen.set(h.eventId, h.age)
      }
    }
  })

  test('80歳に達する最終ターンでは新しい前兆を抽選しない', () => {
    for (const seed of seeds) {
      let s = createGame(seed)
      while (s.age < 77) s = advance(decide(s, 'passive'))
      const last = advance(decide(s, 'passive'))
      expect(last.finished).toBe(true)
      expect(last.news.filter((n) => n.kind === 'omen')).toHaveLength(0)
      expect(last.world.omenHistory).toHaveLength(s.world.omenHistory.length)
    }
  })
})

describe('予測の答え合わせと結果画面（rules §12）', () => {
  test('波は補正±15%以上の業種で、解決直前の保有数が記録される', () => {
    for (const seed of seeds) {
      const s = structuredClone(createGame(seed))
      s.player.holdings = { tech: 1, energy: 2, construction: 3, consumer: 4 }
      for (const r of playToEnd(s).eventRecords) {
        expect(r.resolvedAge - r.omenAge).toBeGreaterThan(0)
        for (const w of r.waves) {
          expect(Math.abs(w.modifier)).toBeGreaterThanOrEqual(0.15)
          expect(w.held).toBe({ tech: 1, energy: 2, construction: 3, consumer: 4 }[w.industryId])
        }
      }
    }
  })

  test('「全業種」の補正は各業種に展開され、±15%未満は波にならない', () => {
    const all: EventRecord[] = []
    for (const seed of seeds) all.push(...playToEnd(createGame(seed)).eventRecords)
    const crisis = all.find((r) => r.eventId === 'financial_crisis' && r.outcomeText === '金融危機に発展')
    expect(crisis?.waves.map((w) => w.industryId).sort()).toEqual(['construction', 'consumer', 'energy', 'tech'])
    const calm = all.find((r) => r.eventId === 'financial_crisis' && r.outcomeText === '公的支援で沈静化')
    expect(calm?.waves).toEqual([])
    const hike = all.find((r) => r.eventId === 'rate_hike' && r.outcomeText === '利上げを実施')
    expect(hike?.waves.map((w) => w.industryId)).toEqual(['construction'])
  })

  test('中間目標は1回だけ記録され、昇進・初配当は起きたターンの年齢で記録される', () => {
    const s = fixture('solania', (x) => {
      x.player.careerPoints = 20
      x.player.holdings.consumer = 10
    })
    const next = advance(s)
    expect(next.milestones).toContainEqual({ id: 'rank_1', age: 23 })
    expect(next.milestones).toContainEqual({ id: 'first_dividend', age: 23 })
    const later = advance(next)
    expect(later.milestones.filter((m) => m.id === 'first_dividend')).toHaveLength(1)
  })

  test('結果画面の4軸には称号がつき、波がなければ予測は「—」（null）', () => {
    for (const seed of seeds.slice(0, 10)) {
      const scores = lifeScores(playToEnd(createGame(seed), activeStrategy))
      expect(scores.assets.title.length).toBeGreaterThan(0)
      expect(scores.career.title.length).toBeGreaterThan(0)
      expect(scores.freedom.title.length).toBeGreaterThan(0)
      if (scores.prediction.ratio !== null) {
        expect(scores.prediction.ratio).toBeGreaterThanOrEqual(0)
        expect(scores.prediction.ratio).toBeLessThanOrEqual(1)
      }
    }
    const quiet = createGame('quiet')
    expect(lifeScores(quiet).prediction.ratio).toBeNull()
  })
})

describe('丸めと記録の再発防止（Fable 0.02 レビュー）', () => {
  test('給与・生活費・手数料は式の値を浮動小数の誤差なく切り捨てる', () => {
    // Novaria engineer, tech 6, 主任, 10 hours: 440 × 1.2 × 1.15 × 10/8 = 759 exactly
    const s = fixture('novaria', (x) => {
      x.player.skills = { finance: 1, tech: 6, social: 1 }
      x.player.jobId = 'engineer'
      x.player.rank = 1
      x.player.careerPoints = 24
      x.player.plan = { work: 10, study: 0, network: 0, side: 0, shop: 0, studyFocus: 'tech' }
    })
    expect(advance(s).lastReport!.salary).toBe(((440 * 12 * 115 * 10) / (10 * 100 * 8)) * 3)
    // Resource shock: living 200 × 1.15 = 230 exactly
    const shock = fixture('solania', (x) => {
      x.world.trends = [{ trendId: 'resource_shock', turnsLeft: 2, startAge: 20 }]
    })
    expect(advance(shock).lastReport!.livingCost).toBe(((200 * 115) / 100) * 3)
    // Finance 7: fee rate 1% − 0.7% = 0.3%, on 1,000 → 3 (0.01 − 0.007 is 0.00299… in floating point)
    const fee = fixture('solania', (x) => {
      x.player.skills.finance = 7
      x.player.cash = 2000
      x.player.holdings.tech = 10
      x.world.prices.tech = 100
    })
    expect(act(fee, { type: 'SET_PORTFOLIO', weights: allIn('cash') }).player.cash).toBe(2000 + 1000 - 3)
  })

  test('昇進と失業が同じ時間進行で起きても、昇進は中間目標と最高役職に残る', () => {
    let checked = 0
    for (let i = 0; i < 100 && checked === 0; i++) {
      const s = structuredClone(createGame(`promo-lay-${i}`))
      s.world.trends = []
      s.world.shifts = [{ shiftId: 'ai_spread', stage: 3, turnsToNext: null, startAge: 20 }]
      s.player.skills = { finance: 1, tech: 1, social: 6 }
      s.player.rank = 2
      s.player.careerPoints = 85
      const next = advance(s)
      if (next.player.decision?.kind !== 'layoff' || next.lastReport!.promotedTo !== 3) continue
      expect(next.milestones).toContainEqual({ id: 'rank_3', age: next.age })
      const done = playToEnd(next)
      expect(lifeScores(done).career.bestRank).toBe(3)
      expect(lifeScores(done).career.jobId).toBe('clerk')
      checked++
    }
    expect(checked).toBe(1)
  })
})

describe('0.02 バランス調整で足したルール（rules §10.3, §12.3）', () => {
  test('不況中は、時代の流れがなくても会社員は約6%の確率で失業する', () => {
    let layoffs = 0
    let n = 0
    for (let i = 0; i < 3000; i++) {
      const s = structuredClone(createGame(`recess-${i}`))
      s.world.trends = []
      s.world.shifts = []
      s.world.economy = 'recession'
      s.player.skills = { finance: 1, tech: 1, social: 4 }
      s.player.jobId = 'sales'
      const next = advance(s)
      if (next.world.economy !== 'recession' || next.world.trends.length > 0) continue
      n++
      if (next.player.decision?.kind === 'layoff') layoffs++
    }
    expect(n).toBeGreaterThan(800)
    expect(Math.abs(layoffs / n - 0.06)).toBeLessThan(0.025)
  })

  test('不況でなく時代の流れもなければ失業しない', () => {
    for (let i = 0; i < 300; i++) {
      const s = structuredClone(createGame(`calm-${i}`))
      s.world.trends = []
      s.world.shifts = []
      s.world.economy = 'boom'
      s.player.jobId = 'clerk'
      const next = advance(s)
      if (next.world.economy === 'recession' || next.world.trends.length > 0) continue
      expect(next.player.decision?.kind).not.toBe('layoff')
    }
  })

  test('失業の選択や引き抜きを受けたターンは、そのあと転職できない', () => {
    for (let i = 0; i < 100; i++) {
      const s = structuredClone(createGame(`loop-${i}`))
      s.world.trends = []
      s.world.shifts = [{ shiftId: 'ai_spread', stage: 3, turnsToNext: null, startAge: 20 }]
      s.player.skills = { finance: 1, tech: 5, social: 4 }
      const next = advance(s)
      if (next.player.decision?.kind !== 'layoff') continue
      const re = act(next, { type: 'RESOLVE_DECISION', optionId: 'reemploy' })
      expect(errorCode(re, { type: 'CHANGE_JOB', jobId: 'sales' })).toBe('ALREADY_CHANGED_JOB')
      const ind = act(next, { type: 'RESOLVE_DECISION', optionId: 'independent' })
      expect(errorCode(ind, { type: 'CHANGE_JOB', jobId: 'engineer' })).toBe('ALREADY_CHANGED_JOB')
      // The counter resets with the next time advance
      expect(errorCode(advance(re), { type: 'CHANGE_JOB', jobId: 'sales' })).not.toBe('ALREADY_CHANGED_JOB')
      return
    }
    throw new Error('no layoff found')
  })

  test('FIRE は65歳未満で始まったターンでだけ達成する', () => {
    const young = fixture('solania', (x) => {
      x.player.holdings.consumer = 300
    })
    expect(advance(young).milestones.map((m) => m.id)).toContain('fire')
    const old = fixture('solania', (x) => {
      x.age = 65
      x.player.skills.tech = 5
      x.player.plan = { work: 0, study: 0, network: 0, side: 10, shop: 0, studyFocus: 'tech' }
    })
    const next = advance(old)
    expect(next.lastReport!.sideIncome).toBeGreaterThan(next.lastReport!.livingCost)
    expect(next.milestones.map((m) => m.id)).not.toContain('fire')
  })
})

// ---------------------------------------------------------------------------
// rules §15: possessions, shops, lottery, life events
// ---------------------------------------------------------------------------

/** Fixture with no pending omens either, so no event result moves prices or shop flow this turn. */
function calm(nation: NationId, patch: (s: GameState) => void = () => {}): GameState {
  return fixture(nation, (s) => {
    s.world.activeEvents = []
    patch(s)
  })
}

/** The shopping-street tile with traffic 60 (no neighbour moves it), where a shop's customers are ×1. */
const SHOP_TILE = 26

/** Opens a shop on an owned tile (given to the player, undamaged, if not owned yet), rules §16.5.1. */
function openShop(s: GameState, shopId: string, tileId = SHOP_TILE): GameState {
  const x = structuredClone(s)
  if (!x.player.tiles.some((t) => t.tileId === tileId)) {
    x.player.tiles.push({ tileId, boughtAge: x.age - 3, price: tilePrice(x, tileId), damage: 0, use: 'none' })
  }
  return act(x, { type: 'TOWN_ACTION', tileId, op: 'shop', shopId })
}
const closeShopAt = (s: GameState, tileId = SHOP_TILE) => act(s, { type: 'TOWN_ACTION', tileId, op: 'close_shop' })

/** Puts a life event in front of the player, as the engine would build it. */
function withEvent(s: GameState, eventId: LifeEventId, amountRoll = 0.5, hiddenRoll = 0.5): GameState {
  const x = structuredClone(s)
  x.player.decision = lifeEventDecision(x, eventId, amountRoll)
  x.player.eventRoll = hiddenRoll
  return x
}

/** Resolves the pending decision; in a meeting, 'date' goes with the first person offered. */
const choose = (s: GameState, optionId: string) =>
  act(s, { type: 'RESOLVE_DECISION', optionId, personId: s.player.decision?.options.find((o) => o.id === optionId)?.personId })

describe('持ち時間の店の区分（rules §15.1）', () => {
  test('店を持っていないと店の時間は使えず、省略すると0になる', () => {
    const s = calm('novaria')
    const plan = { work: 6, study: 2, network: 0, side: 0, studyFocus: 'tech' }
    expect(errorCode(s, { type: 'SET_PLAN', plan: { ...plan, shop: 2 } })).toBe('SHOP_LOCKED')
    expect(act(s, { type: 'SET_PLAN', plan: { ...plan, work: 8 } }).player.plan.shop).toBe(0)
    const owner = openShop(calm('novaria', (x) => (x.player.cash = 5000)), 'diner')
    expect(act(owner, { type: 'SET_PLAN', plan: { ...plan, shop: 2 } }).player.plan.shop).toBe(2)
    expect(errorCode(owner, { type: 'SET_PLAN', plan: { ...plan, shop: 3 } })).toBe('INVALID_PLAN')
  })
})

describe('持ちもの（rules §15.2）', () => {
  test('持ち家は町のマスに置き換わり、家としては売り買いできない（rules §16.3）', () => {
    const s = calm('novaria', (x) => (x.player.cash = 5000))
    expect(errorCode(s, { type: 'BUY_ASSET', assetId: 'home' })).toBe('UNKNOWN_ASSET')
    expect(errorCode(s, { type: 'SELL_ASSET', assetId: 'home' })).toBe('UNKNOWN_ASSET')
  })

  test('現金が足りない・存在しない持ちものは拒否され、状態は変わらない', () => {
    const s = calm('novaria', (x) => (x.player.cash = 100))
    expect(errorCode(s, { type: 'BUY_ASSET', assetId: 'pc' })).toBe('INSUFFICIENT_CASH')
    expect(errorCode(s, { type: 'BUY_ASSET', assetId: 'yacht' })).toBe('UNKNOWN_ASSET')
    expect(errorCode(s, { type: 'SELL_ASSET', assetId: 'yacht' })).toBe('UNKNOWN_ASSET')
    expect(s.player.cash).toBe(100)
  })

  test('仕事用PCは150で、3回の時間進行のあいだ副業×1.3・経験値+1。使える間は買えず、売れない', () => {
    const base = calm('novaria', (x) => {
      x.player.cash = 1000
      x.player.skills.tech = 5
      x.player.plan = { work: 6, study: 2, network: 0, side: 2, shop: 0, studyFocus: 'finance' }
      x.player.skills.finance = 9 // 9→10 needs 9 XP: no level-up in these turns
    })
    let s = act(base, { type: 'BUY_ASSET', assetId: 'pc' })
    expect(s.player.cash).toBe(1000 - 150)
    expect(errorCode(s, { type: 'BUY_ASSET', assetId: 'pc' })).toBe('ASSET_LIMIT')
    expect(errorCode(s, { type: 'SELL_ASSET', assetId: 'pc' })).toBe('NOT_SELLABLE')
    // Side: 2 h × (10 + 6 × 5) = 80 a year; with the PC floor(80 × 1.3) = 104
    for (let turn = 1; turn <= 3; turn++) {
      s = decide(s, 'passive')
      s.player.studyXp.finance = 0
      const xpBefore = 0
      s = advance(s)
      expect(s.lastReport!.sideIncome).toBe(104 * 3)
      expect(s.player.studyXp.finance - xpBefore).toBe(2 + 1)
    }
    expect(s.player.pcTurnsLeft).toBe(0)
    s = advance(decide(s, 'passive'))
    expect(s.lastReport!.sideIncome).toBe(80 * 3)
    expect(errorCode(decide(s, 'passive'), { type: 'BUY_ASSET', assetId: 'pc' })).not.toBe('ASSET_LIMIT')
  })

  test('選択待ちの出来事がある間は、持ちものの売買はできない', () => {
    const s = withEvent(calm('novaria', (x) => (x.player.cash = 5000)), 'illness')
    expect(errorCode(s, { type: 'BUY_ASSET', assetId: 'pc' })).toBe('DECISION_PENDING')
    expect(errorCode(s, { type: 'SELL_ASSET', assetId: 'diner' })).toBe('DECISION_PENDING')
    expect(errorCode(s, { type: 'TOWN_ACTION', tileId: 1, op: 'buy' })).toBe('DECISION_PENDING')
    expect(errorCode(s, { type: 'ADVANCE_TIME' })).toBe('DECISION_PENDING')
    expect(errorCode(s, { type: 'CHANGE_JOB', jobId: 'sales' })).toBe('DECISION_PENDING')
  })
})

describe('お店（rules §15.3）', () => {
  test('開店費1,000で食堂を開く（何軒まで開けるかは §20.3）', () => {
    const s = openShop(calm('novaria', (x) => (x.player.cash = 3000)), 'diner')
    expect(s.player.cash).toBe(2000)
    expect(s.player.shops[0]).toMatchObject({ shopId: 'diner', reputation: 1, staff: 0 })
  })

  test('店の利益 = floor(時間 × (21 + 4 × 対人) × 評判 × 客足) − 固定費 80 × 自分のマス 0.25 を3年分。評判は時間3以上で+0.1', () => {
    let s = openShop(calm('novaria', (x) => (x.player.cash = 3000)), 'diner')
    s = act(s, { type: 'SET_PLAN', plan: { work: 3, study: 2, network: 0, side: 0, shop: 5, studyFocus: 'tech' } })
    const next = advance(s)
    const r = next.lastReport!.shops[0]
    expect(r.reputationBefore).toBe(1)
    expect(r.reputationAfter).toBe(1.1)
    // social 2 → 21 + 4 × 2 = 29 per hour; no era, no event; recession × 0.85 only if this turn ended in recession
    const flowTenths = next.world.economy === 'recession' ? 85 : 100
    const yearSales = Math.floor((5 * 29 * 11 * flowTenths) / 1000)
    expect(r.sales).toBe(yearSales * 3)
    // The shop stands on the player's own tile: no rent, fixed cost × 0.25 (rules §16.5.2)
    expect(r.fixedCost).toBe(20 * 3)
    expect(r.profit).toBe((yearSales - 20) * 3)
    // Cash = before + salary + side + dividends − living − interest + shop profit
    const t = next.lastReport!
    expect(next.player.cash).toBe(
      s.player.cash + t.salary + t.sideIncome + t.dividends + t.pension + t.partnerIncome - t.livingCost - t.interest + r.profit,
    )
  })

  test('店の時間0でも固定費はかかり、評判は1以下で−0.1、範囲は0.5〜2.0', () => {
    let s = openShop(calm('novaria', (x) => (x.player.cash = 3000)), 'diner')
    s.player.shops[0].reputation = 0.5
    const idle = advance(s)
    expect(idle.lastReport!.shops[0].profit).toBe(-20 * 3)
    expect(idle.player.shops[0].reputation).toBe(0.5)
    s.player.shops[0].reputation = 2
    s = act(s, { type: 'SET_PLAN', plan: { work: 0, study: 0, network: 0, side: 0, shop: 10, studyFocus: 'tech' } })
    expect(advance(s).player.shops[0].reputation).toBe(2)
    s = act(s, { type: 'SET_PLAN', plan: { work: 8, study: 0, network: 0, side: 0, shop: 2, studyFocus: 'tech' } })
    expect(advance(s).player.shops[0].reputation).toBe(2) // 2 hours: neither grows nor shrinks
  })

  test('感染症の流行では食堂の客足が半分になり、理由が明細に出る', () => {
    let s = openShop(calm('novaria', (x) => (x.player.cash = 3000)), 'diner')
    s = act(s, { type: 'SET_PLAN', plan: { work: 5, study: 0, network: 0, side: 0, shop: 5, studyFocus: 'tech' } })
    s.world.trends = [{ trendId: 'pandemic_wave', turnsLeft: 3, startAge: 20 }]
    const r = advance(s).lastReport!.shops[0]
    expect(r.flowFactors).toContainEqual({ source: 'trend', id: 'pandemic_wave', multiplier: 0.5 })
  })

  test('店を閉めると開店費の30%が戻り、店の時間は仕事に移る', () => {
    let s = openShop(calm('novaria', (x) => (x.player.cash = 3000)), 'diner')
    s = act(s, { type: 'SET_PLAN', plan: { work: 4, study: 2, network: 0, side: 0, shop: 4, studyFocus: 'tech' } })
    const closed = closeShopAt(s)
    expect(closed.player.cash).toBe(s.player.cash + 300)
    expect(closed.player.shops).toEqual([])
    expect(closed.player.tiles.find((t) => t.tileId === SHOP_TILE)?.use).toBe('none')
    expect(closed.player.plan).toMatchObject({ work: 8, shop: 0 })
  })

  test('純資産 = 現金 + 株 + 自分のマスの評価額の合計 + 店の残り価値（rules §15.5、§16.4.2）', () => {
    let s = calm('novaria', (x) => (x.player.cash = 9000))
    s = act(s, { type: 'TOWN_ACTION', tileId: 1, op: 'buy' })
    s = act(s, { type: 'TOWN_ACTION', tileId: 5, op: 'buy' })
    s = openShop(s, 'diner')
    s.player.holdings.tech = 3
    // Damage 20 on the residential tile: value = price × 180/200; the vacant tile and the (undamaged) shop's tile keep their price
    const tiles = Math.floor((tilePrice(s, 1) * 180) / 200) + tilePrice(s, 5) + tilePrice(s, SHOP_TILE)
    expect(netWorth(s)).toBe(s.player.cash + stockValue(s) + tiles + 300)
  })
})

describe('株の取得額（rules §15.4）', () => {
  test('方針で買うと代金を足し、売ると平均法で減らし、全部売ると0', () => {
    let s = calm('novaria', (x) => {
      x.player.cash = 0 // below the reserve: only the stocks are invested
      x.player.holdings.energy = 15
      x.player.costBasis.energy = 15 * 120
      x.world.prices.energy = 137
    })
    const basis = 15 * 120
    expect(averageCost(s, 'energy')).toBe(basis / 15)
    expect(unrealizedPnl(s, 'energy')).toBe(15 * 137 - basis)
    // Half in energy: the policy works with 15 × 137 − a year of living cost (the cash is 0)
    const kept = Math.floor(Math.floor((15 * 137 - annualLivingCost(s)) / 2) / 137)
    s = act(s, { type: 'SET_PORTFOLIO', weights: { ...allIn('energy'), energy: 50, cash: 50 } })
    expect(s.player.holdings.energy).toBe(kept)
    expect(s.player.costBasis.energy).toBe(basis - Math.floor((basis * (15 - kept)) / 15))
    s = act(s, { type: 'SET_PORTFOLIO', weights: allIn('cash') })
    expect(s.player.costBasis.energy).toBe(0)
    expect(averageCost(s, 'energy')).toBeNull()
    s.player.cash = 10000
    const p = s.world.prices.tech
    s = act(s, { type: 'SET_PORTFOLIO', weights: allIn('tech') })
    expect(s.player.costBasis.tech).toBe(s.player.holdings.tech * p)
  })

  test('配当は業種ごとに累計される', () => {
    const s = calm('novaria', (x) => (x.player.holdings.consumer = 100))
    const next = advance(s)
    expect(next.player.dividendsReceived.consumer).toBe(next.lastReport!.dividends)
  })
})

describe('宝くじ（rules §15.6）', () => {
  test('掛け金は10・30・100、1ターン1回、現金から即時に引く', () => {
    const s = calm('novaria', (x) => (x.player.cash = 500))
    expect(errorCode(s, { type: 'BUY_LOTTERY', stake: 20 })).toBe('INVALID_STAKE')
    const bought = act(s, { type: 'BUY_LOTTERY', stake: 30 })
    expect(bought.player.cash).toBe(470)
    expect(errorCode(bought, { type: 'BUY_LOTTERY', stake: 10 })).toBe('ALREADY_BOUGHT')
    expect(errorCode(calm('novaria', (x) => (x.player.cash = 50)), { type: 'BUY_LOTTERY', stake: 100 })).toBe(
      'INSUFFICIENT_CASH',
    )
    // The next turn can buy again
    expect(errorCode(advance(decide(bought, 'passive')), { type: 'BUY_LOTTERY', stake: 10 })).not.toBe('ALREADY_BOUGHT')
  })

  test('期待値は掛け金の45%で、払い戻しは等級の倍率どおり（当たりは約12%）', () => {
    const ev = LOTTERY_PRIZES.reduce((sum, p) => sum + p.probability * p.multiplier, 0)
    expect(Math.abs(ev - 0.45)).toBeLessThan(1e-9)
    expect(LOTTERY_EXPECTED_RETURN).toBe(0.45)
    let wins = 0
    const n = 1500
    for (let i = 0; i < n; i++) {
      const s = act(calm('novaria', (x) => (x.personalSeed = `lot-${i}`)), { type: 'BUY_LOTTERY', stake: 100 })
      s.personalRng = new Rng(i * 7919 + 1).state
      const next = advance(s)
      const r = next.lastReport!.lottery!
      expect([0, 50, 500, 5000, 100000]).toContain(r.payout)
      if (r.payout > 0) wins++
      expect(next.player.luck.lotteryWon).toBe(r.payout)
      expect(next.player.luck.lotteryStaked).toBe(100)
    }
    expect(Math.abs(wins / n - 0.1222)).toBeLessThan(0.03)
  })
})

describe('人生の出来事（rules §15.7）', () => {
  test('大の確率は 5% + 3% × 前の大からの回数、上限30%', () => {
    expect(bigEventChance(0)).toBeCloseTo(0.05)
    expect(bigEventChance(4)).toBeCloseTo(0.17)
    expect(bigEventChance(9)).toBeCloseTo(0.3)
    expect(bigEventChance(20)).toBeCloseTo(0.3)
  })

  test('個人用乱数は毎ターン必ず8回だけ引く（行動・持ちもの・出来事に関係なく）', () => {
    expect(PERSONAL_DRAWS_PER_TURN).toBe(8)
    for (const seed of seeds.slice(0, 10)) {
      let s = createGame(seed)
      while (!s.finished) {
        s = activeStrategy(s)
        if (s.player.cash > 200) s = act(s, { type: 'BUY_LOTTERY', stake: 10 })
        const before = new Rng(s.personalRng)
        for (let i = 0; i < 8; i++) before.next()
        s = advance(s)
        expect(s.personalRng).toBe(before.state)
      }
    }
  })

  test('持ちもの・宝くじ・出来事の選択で、世界の系列は変わらない', () => {
    const possessions = (s: GameState) => {
      let next = activeStrategy(s)
      for (const assetId of ['home', 'diner', 'pc']) {
        const r = applyAction(next, { type: 'BUY_ASSET', assetId })
        if (r.ok) next = r.state
      }
      const r = applyAction(next, { type: 'BUY_LOTTERY', stake: 10 })
      return r.ok ? r.state : next
    }
    for (const seed of seeds.slice(0, 10)) {
      const passive = worldTrace(createGame(seed, 'a'))
      const active = worldTrace(createGame(seed, 'b'), possessions)
      expect(active).toEqual(passive)
    }
  })

  test('出来事は80歳到達の時間進行では起きず、起きたら選べる選択肢が必ず1つ以上ある', () => {
    const seen = new Set<LifeEventId>()
    for (const seed of seeds) {
      let s = createGame(seed)
      while (!s.finished) {
        s = advance(decide(s, 'active'))
        const d = s.player.decision
        if (d?.kind === 'event') {
          seen.add(d.eventId!)
          expect(d.options.some((o) => o.available)).toBe(true)
          expect(s.lastReport!.lifeEvent).toBe(d.eventId)
        }
      }
      expect(s.player.decision).toBeNull()
      expect(s.lastReport!.lifeEvent).toBeNull()
    }
    // Small and big events both show up in ordinary play
    expect([...seen].some((id) => LIFE_EVENTS[id].size === 'small')).toBe(true)
    expect([...seen].some((id) => LIFE_EVENTS[id].size === 'big')).toBe(true)
  })

  test('どの出来事のどの選択肢にも文面がある', () => {
    for (const id of LIFE_EVENT_IDS) {
      const text = LIFE_EVENT_TEXT[id]
      expect(text.title.length).toBeGreaterThan(0)
      for (const o of LIFE_EVENTS[id].options) expect(text.options[o.id]).toBeDefined()
      expect(LIFE_EVENTS[id].options.some((o) => !o.requires)).toBe(true)
    }
  })

  test('遺産：受け取ると+X、一部を家族に渡すと+X/2と人脈+10', () => {
    const s = withEvent(calm('novaria', (x) => (x.age = 50)), 'inherit', 0.5)
    const x = s.player.decision!.amount!
    expect(x).toBe(Math.floor((800 + 0.5 * 700) / 10) * 10)
    expect(choose(s, 'take').player.cash).toBe(s.player.cash + x)
    const shared = choose(s, 'share')
    expect(shared.player.cash).toBe(s.player.cash + Math.floor(x / 2))
    expect(shared.player.network).toBe(s.player.network + 10)
    expect(shared.player.decision).toBeNull()
  })

  test('入院で治療に専念すると現金−400、次の1ターンだけ仕事の稼ぎが半分', () => {
    const base = calm('novaria')
    const s = choose(withEvent(base, 'illness'), 'rest')
    expect(s.player.cash).toBe(base.player.cash - 400)
    const full = salaryAt(base, 'clerk', 0)
    const first = advance(s)
    expect(first.lastReport!.salary).toBe(Math.floor(full / 2) * 3)
    first.player.decision = null
    // The modifier is gone after one advance (study may have raised the clerk's salary meanwhile)
    expect(first.player.modifiers).toEqual([])
    expect(advance(first).lastReport!.salary).toBe(salaryAt(first, 'clerk', 0) * 3)
  })

  test('事故で早く戻ると、次の2ターンは学習が身につかない', () => {
    let s = choose(withEvent(calm('novaria', (x) => (x.player.skills.finance = 9)), 'accident'), 'rush')
    s = act(s, { type: 'SET_PLAN', plan: { work: 6, study: 4, network: 0, side: 0, shop: 0, studyFocus: 'finance' } })
    for (const expected of [0, 0, 4]) {
      const before = s.player.studyXp.finance
      s = advance(s)
      expect(s.player.studyXp.finance - before).toBe(expected)
      s.player.decision = null
    }
  })

  test('職場の人間関係：対人5未満では「話して収める」を選べず、我慢すると累計−8（0未満にならない）', () => {
    const s = withEvent(calm('novaria', (x) => (x.player.careerPoints = 5)), 'workplace')
    expect(errorCode(s, { type: 'RESOLVE_DECISION', optionId: 'talk' })).toBe('OPTION_UNAVAILABLE')
    expect(choose(s, 'endure').player.careerPoints).toBe(0)
  })

  test('一緒に暮らすと生活費1.5倍、パートナーの収入が入り、65歳以降は年60', () => {
    const dating = choose(withEvent(calm('verdia'), 'meet'), 'date')
    expect(dating.player.partner).toMatchObject({ status: 'dating' })
    const s = withEvent(dating, 'move_in', 0.4)
    const x = s.player.decision!.amount!
    // The first person offered is of the local type: 150–300 (rules §19.3)
    expect(dating.player.partner?.type).toBe('local')
    expect(x).toBe(Math.floor((150 + 0.4 * 150) / 10) * 10)
    const living = choose(s, 'live')
    const next = advance(living)
    expect(next.lastReport!.partnerIncome).toBe(x * 3)
    expect(next.lastReport!.livingCost).toBe(Math.floor(200 * 1.2 * 1.5) * 3)
    living.age = 65
    expect(advance(living).lastReport!.partnerIncome).toBe(60 * 3)
    expect(choose(s, 'part').player.partner).toBeNull()
  })

  test('起業の出資：払った額は3回目の時間進行で、隠れた乱数どおりに×6・×1.5・0で戻る', () => {
    for (const [roll, multiplierTenths] of [[0.05, 60], [0.2, 15], [0.9, 0]] as const) {
      const s = withEvent(calm('novaria', (x) => (x.player.cash = 2000)), 'startup_invite', 0.5, roll)
      const x = s.player.decision!.amount!
      expect(x).toBe(1000)
      let t = choose(s, 'invest')
      expect(t.player.cash).toBe(1000)
      expect(JSON.stringify(investmentView(t))).not.toContain(String(roll))
      expect(JSON.stringify(s.player.decision)).not.toContain(String(roll))
      for (let i = 0; i < 2; i++) {
        t = advance(t)
        expect(t.lastReport!.investment).toBeNull()
        t.player.decision = null
      }
      t = advance(t)
      expect(t.lastReport!.investment!.payout).toBe((x * multiplierTenths) / 10)
      expect(t.player.investment).toBeNull()
      expect(t.player.luck).toMatchObject({ invested: x, investReturned: (x * multiplierTenths) / 10 })
    }
  })

  test('人脈50以上で出資すると、×6と×1.5の確率がそれぞれ+3%', () => {
    const s = withEvent(calm('novaria', (x) => ((x.player.cash = 2000), (x.player.network = 50))), 'startup_invite')
    expect(choose(s, 'invest').player.investment!.chances).toEqual({ big: 0.13, small: 0.28 })
  })

  test('家を譲る話：住宅地のマスを値段の70%で買って住む。Xに足りなければ買えない。マスの数は問わない', () => {
    const s = withEvent(calm('novaria', (x) => (x.player.cash = 5000)), 'home_deal')
    const x = s.player.decision!.amount!
    expect(x).toBe(Math.floor((tilePrice(s, 1) * 7) / 10))
    const bought = choose(s, 'buy')
    expect(bought.player.cash).toBe(5000 - x)
    expect(bought.player.tiles).toEqual([{ tileId: 1, boughtAge: s.age, price: x, damage: 20, use: 'live' }])
    expect(livingTile(bought.player)).toMatchObject({ tileId: 1, use: 'live' })
    const full = structuredClone(s)
    full.player.tiles = [5, 11, 23].map((tileId) => ({ tileId, boughtAge: 20, price: 400, damage: 0, use: 'none' as const }))
    full.player.decision = lifeEventDecision(full, 'home_deal', 0.5)
    expect(full.player.decision.options.find((o) => o.id === 'buy')!.available).toBe(true)
    const poor = structuredClone(s)
    poor.player.cash = x - 1
    expect(errorCode(poor, { type: 'RESOLVE_DECISION', optionId: 'buy' })).toBe('INSUFFICIENT_CASH')
  })

  test('家を譲る話は、譲れる住宅地のマス（町の人のもの）が残っていないと起きない（backlog CX-2）', () => {
    const homes = TOWN_LAYOUT.flatMap((d, i) => (d === 'homes' ? [i] : []))
    const s = calm('novaria', (x) => {
      x.player.cash = 50000
      x.player.tiles = homes.map((tileId) => ({ tileId, boughtAge: 20, price: 400, damage: 0, use: 'none' as const }))
      x.world.town.listed = []
    })
    expect(LIFE_EVENTS.home_deal.condition(eventContext(s))).toBe(false)
    const oneLeft = calm('novaria', (x) => {
      x.player.cash = 50000
      x.player.tiles = homes.slice(1).map((tileId) => ({ tileId, boughtAge: 20, price: 400, damage: 0, use: 'none' as const }))
    })
    expect(LIFE_EVENTS.home_deal.condition(eventContext(oneLeft))).toBe(true)
    // Even if the decision is forced, buying takes no money and adds no tile, and time goes on.
    const forced = structuredClone(s)
    forced.player.decision = lifeEventDecision(forced, 'home_deal', 0.5)
    const after = choose(forced, 'buy')
    expect(after.player.cash).toBe(50000)
    expect(after.player.tiles.map((t) => t.tileId)).toEqual(homes)
    expect(advance(after).age).toBe(s.age + 3)
  })

  test('店を継ぐと、500＋商店街のマスの値段の50%で、そのマスごと評判1.3の食堂を持つ（rules §16.5.1）', () => {
    const base = calm('novaria', (x) => (x.player.cash = 5000))
    // The first shopping-street tile of the town's people in layout order: tile 2 is the rival's, so tile 8
    const cost = 500 + Math.floor(tilePrice(base, 8) * 0.5)
    const offer = withEvent(base, 'shop_offer')
    expect(offer.player.decision!.amount).toBe(cost)
    const s = choose(offer, 'take_over')
    expect(s.player.cash).toBe(5000 - cost)
    expect(s.player.shops[0]).toMatchObject({ shopId: 'diner', reputation: 1.3, tileId: 8 })
    expect(s.player.tiles).toEqual([{ tileId: 8, boughtAge: s.age, price: tilePrice(base, 8), damage: 20, use: 'shop' }])
    // Closing returns 30% of the diner's opening cost; the tile stays
    const closed = choose(withEvent(s, 'competitor'), 'close')
    expect(closed.player.shops).toEqual([])
    expect(closed.player.cash).toBe(s.player.cash + 300)
    expect(closed.player.tiles[0].use).toBe('none')
    // With tile 8 owned, the next one along is offered; any number of tiles may take it (rules §20.2.2)
    const owns8 = calm('novaria', (x) => {
      x.player.cash = 5000
      x.player.tiles = [{ tileId: 8, boughtAge: 20, price: 1000, damage: 0, use: 'none' }]
    })
    expect(withEvent(owns8, 'shop_offer').player.decision!.amount).toBe(500 + Math.floor(tilePrice(owns8, 14) * 0.5))
    const full = calm('novaria', (x) => {
      x.player.cash = 5000
      x.player.tiles = [0, 1, 5].map((tileId) => ({ tileId, boughtAge: 20, price: 1000, damage: 0, use: 'none' as const }))
    })
    expect(withEvent(full, 'shop_offer').player.decision!.options).toContainEqual({ id: 'take_over', available: true })
  })

  test('店をマスに開く：建物あり・使っていないマス・店は1軒。住む・貸すマスには開けず、店のマスには住めない・貸せない', () => {
    const s = calm('novaria', (x) => {
      x.player.cash = 9000
      x.player.tiles = [
        { tileId: SHOP_TILE, boughtAge: 20, price: 1000, damage: 0, use: 'none' },
        { tileId: 5, boughtAge: 20, price: 400, damage: 0, use: 'none' },
        { tileId: 1, boughtAge: 20, price: 1200, damage: 20, use: 'live' },
      ]
    })
    const shop = (tileId: number, shopId = 'diner') => errorCode(s, { type: 'TOWN_ACTION', tileId, op: 'shop', shopId })
    expect(shop(5)).toBe('NO_BUILDING')
    expect(shop(1)).toBe('ACTION_UNAVAILABLE')
    expect(shop(7)).toBe('NOT_OWNED')
    expect(shop(SHOP_TILE, 'yacht')).toBe('UNKNOWN_ASSET')
    expect(errorCode(calm('novaria', (x) => (x.player.tiles = s.player.tiles)), { type: 'TOWN_ACTION', tileId: SHOP_TILE, op: 'shop', shopId: 'inn' })).toBe(
      'INSUFFICIENT_CASH',
    )
    const open = act(s, { type: 'TOWN_ACTION', tileId: SHOP_TILE, op: 'shop', shopId: 'diner' })
    expect(open.player.cash).toBe(9000 - 1000)
    expect(open.player.shops[0]).toMatchObject({ shopId: 'diner', tileId: SHOP_TILE, openedAge: s.age })
    expect(open.player.tiles[0].use).toBe('shop')
    for (const op of ['live', 'rent']) expect(errorCode(open, { type: 'TOWN_ACTION', tileId: SHOP_TILE, op })).toBe('ACTION_UNAVAILABLE')
    expect(errorCode(open, { type: 'TOWN_ACTION', tileId: 1, op: 'close_shop' })).toBe('ACTION_UNAVAILABLE')
    // BUY_ASSET / SELL_ASSET no longer open or close shops
    expect(errorCode(s, { type: 'BUY_ASSET', assetId: 'diner' })).toBe('DEPRECATED')
    expect(errorCode(open, { type: 'SELL_ASSET', assetId: 'diner' })).toBe('DEPRECATED')
  })

  test('店のマスを売ると店も閉め、戻りとマスの代金が入る', () => {
    let s = openShop(calm('novaria', (x) => (x.player.cash = 9000)), 'diner')
    const sold = act(s, { type: 'TOWN_ACTION', tileId: SHOP_TILE, op: 'sell' })
    expect(sold.player.shops).toEqual([])
    expect(sold.player.tiles).toEqual([])
    expect(sold.player.cash).toBe(s.player.cash + 300 + Math.floor(tilePrice(s, SHOP_TILE) * 0.95))
  })

  test('客足 × 人通りの倍率 1 + trafficWeight × (人通り/60 − 1)：食堂は駅のそばで上がり、ネットの店は変わらない', () => {
    const turn = (shopId: string, tileId: number) => {
      const s = act(openShop(calm('novaria', (x) => (x.player.cash = 9000)), shopId, tileId), {
        type: 'SET_PLAN',
        plan: { work: 5, study: 0, network: 0, side: 0, shop: 5, studyFocus: 'tech' },
      })
      return advance(s).lastReport!.shops[0].flowFactors.filter((f) => f.source === 'traffic')
    }
    // Tile 2 (shops next to a station): traffic 70
    expect(turn('diner', 2)).toEqual([{ source: 'traffic', id: 'shops', multiplier: 1 + 0.5 * (70 / 60 - 1) }])
    expect(turn('grocery', 2)).toEqual([{ source: 'traffic', id: 'shops', multiplier: 1 + 0.4 * (70 / 60 - 1) }])
    // Tile 1 (homes): traffic 30; an inn far from the station barely minds
    expect(turn('classroom', 1)).toEqual([{ source: 'traffic', id: 'homes', multiplier: 1 + 0.25 * (30 / 60 - 1) }])
    expect(turn('inn', 1)).toEqual([{ source: 'traffic', id: 'homes', multiplier: 1 + 0.15 * (30 / 60 - 1) }])
    expect(turn('online_shop', 1)).toEqual([])
    expect(turn('diner', SHOP_TILE)).toEqual([])
  })

  test('店のマスの傷みは評判の上限を下げる：上限 × (1 − 傷み/200)', () => {
    let s = openShop(calm('novaria', (x) => (x.player.cash = 9000)), 'diner')
    s.player.shops[0].reputation = 2
    s.player.tiles[0].damage = 50
    s = act(s, { type: 'SET_PLAN', plan: { work: 0, study: 0, network: 0, side: 0, shop: 10, studyFocus: 'tech' } })
    // The reputation moves (step 7) before the tile wears (step 10): max 2.0 × (1 − 50/200) = 1.5
    const n = advance(s)
    expect(n.player.shops[0].reputation).toBe(1.5)
    expect(n.player.tiles[0].damage).toBe(58)
    // Effects that raise it are capped the same way
    const worn = structuredClone(n)
    worn.player.tiles[0].damage = 100
    expect(choose(withEvent(worn, 'regulars'), 'cherish').player.shops[0].reputation).toBe(1)
  })

  test('家・店の評判2.0・一緒に暮らす、で中間目標に届く', () => {
    let s = calm('novaria', (x) => (x.player.cash = 6000))
    s = act(s, { type: 'TOWN_ACTION', tileId: 1, op: 'buy' })
    s = act(s, { type: 'TOWN_ACTION', tileId: 1, op: 'live' })
    s = openShop(s, 'diner')
    s = act(s, { type: 'SET_PLAN', plan: { work: 5, study: 0, network: 0, side: 0, shop: 5, studyFocus: 'tech' } })
    s.player.shops[0].reputation = 2
    s.player.partner = { status: 'living', since: 20, income: 200, personId: 'sou', type: 'local' }
    const ids = advance(s).milestones.map((m) => m.id)
    expect(ids).toEqual(expect.arrayContaining(['home_owner', 'shop_fame', 'partner']))
  })
})

describe('お店の種類（rules §15.3.1）', () => {
  test('7種の店が開店費どおりに開ける', () => {
    const costs = { diner: 1000, grocery: 1200, online_shop: 400, classroom: 600, inn: 3000, home_service: 800, food_truck: 400 }
    for (const [shopId, cost] of Object.entries(costs)) {
      const s = openShop(calm('novaria', (x) => (x.player.cash = 5000)), shopId)
      expect(s.player.cash).toBe(5000 - cost)
      expect(s.player.shops[0].shopId).toBe(shopId)
    }
  })

  test('評判の伸び・落ちは店ごと：食品店は2時間以上で+0.05、0時間で−0.05、範囲0.7〜1.5', () => {
    const open = (hours: number, reputation: number) => {
      const s = openShop(calm('novaria', (x) => (x.player.cash = 5000)), 'grocery')
      s.player.shops[0].reputation = reputation
      s.player.plan = { work: 10 - hours, study: 0, network: 0, side: 0, shop: hours, studyFocus: 'tech' }
      return advance(s).player.shops[0].reputation
    }
    expect(open(2, 1)).toBe(1.05)
    expect(open(1, 1)).toBe(1)
    expect(open(0, 1)).toBe(0.95)
    expect(open(5, 1.5)).toBe(1.5)
    expect(open(0, 0.7)).toBe(0.7)
  })

  test('商店を営む家庭に生まれると、開店時の評判が+0.1（上限は超えない）', () => {
    const modest = calm('novaria', (x) => ((x.player.originId = 'modest'), (x.player.cash = 5000)))
    expect(openShop(modest, 'diner').player.shops[0].reputation).toBe(1.1)
    const other = calm('novaria', (x) => ((x.player.originId = 'middle'), (x.player.cash = 5000)))
    expect(openShop(other, 'diner').player.shops[0].reputation).toBe(1)
    // Taking over a shop with regulars (1.3) also gets the bonus
    expect(choose(withEvent(modest, 'shop_offer'), 'take_over').player.shops[0].reputation).toBe(1.4)
  })
})

describe('前兆の回数と記録の重複（rules §10 R-1、S10）', () => {
  test('同じイベントの前兆は、1回の人生で2回まで', () => {
    for (let i = 0; i < 300; i++) {
      const s = playToEnd(createGame(`r1-${i}`))
      const counts = new Map<string, number>()
      for (const h of s.world.omenHistory) counts.set(h.eventId, (counts.get(h.eventId) ?? 0) + 1)
      expect(Math.max(...counts.values())).toBeLessThanOrEqual(2)
    }
  })

  test('「このとき保有」の同じ注記は、人生の記録に1回だけ出る', () => {
    for (const seed of seeds) {
      const start = structuredClone(createGame(seed))
      start.player.holdings.tech = 24
      start.player.costBasis.tech = 24 * start.world.prices.tech
      const s = playToEnd(start)
      const notes = s.lifeLog.map((e) => /（このとき保有：.*）$/.exec(e.text)?.[0]).filter((n) => n !== undefined)
      expect(new Set(notes).size).toBe(notes.length)
    }
  })
})

const lifeAction = (actionId: string, option?: string): Action => ({ type: 'LIFE_ACTION', actionId, option })

describe('地域（rules §15.11）', () => {
  test('初期の地域は生まれで決まる（資産家＝都心、技術者＝郊外、商店＝地方）', () => {
    const expected = { wealthy: 'city', middle: 'suburb', modest: 'rural' } as const
    for (const seed of seeds) {
      const s = createGame(seed)
      expect(s.player.region).toBe(expected[s.player.originId])
    }
  })

  test('都心は生活費×1.4・年収×1.25・家×1.5、地方は×0.7・×0.85・×0.6', () => {
    const at = (region: 'city' | 'suburb' | 'rural') => calm('novaria', (x) => (x.player.region = region))
    // novaria living 1.0: floor(200 × m)
    expect(advance(at('city')).lastReport!.livingCost).toBe(280 * 3)
    expect(advance(at('rural')).lastReport!.livingCost).toBe(140 * 3)
    const base = districtPrice(at('suburb'), 'homes')
    expect(districtPrice(at('city'), 'homes')).toBe(Math.floor((base * 15) / 10))
    expect(districtPrice(at('rural'), 'homes')).toBe(Math.floor((base * 6) / 10))
    const salary = salaryAt(at('suburb'), 'engineer', 0)
    expect(Math.abs(salaryAt(at('city'), 'engineer', 0) - salary * 1.25)).toBeLessThan(1)
    expect(Math.abs(salaryAt(at('rural'), 'engineer', 0) - salary * 0.85)).toBeLessThan(1)
  })

  test('地方の店は客足×0.8・固定費×0.6（自分のマスの×0.25と掛け算）で、理由が明細に出る', () => {
    let s = openShop(calm('novaria', (x) => ((x.player.region = 'rural'), (x.player.cash = 3000))), 'diner')
    s = act(s, { type: 'SET_PLAN', plan: { work: 5, study: 0, network: 0, side: 0, shop: 5, studyFocus: 'tech' } })
    const r = advance(s).lastReport!.shops[0]
    expect(r.flowFactors).toContainEqual({ source: 'region', id: 'rural', multiplier: 0.8 })
    expect(r.fixedCost).toBe(Math.floor((80 * 6 * 25) / 1000) * 3)
    // The same yearly value is available before opening, for the shop list
    expect(shopFixedCost(s, 'diner')).toBe(Math.floor((80 * 6 * 25) / 1000))
    expect(shopFixedCost(calm('novaria'), 'inn')).toBe(Math.floor(SHOPS.inn.fixedCostPerYear / 4))
  })

  test('出来事の重みは地域で変わる（都心は出会い×1.5、地方は家の話×1.5）', () => {
    expect(lifeEventWeight(calm('novaria', (x) => (x.player.region = 'city')), 'meet')).toBe(1.5)
    expect(lifeEventWeight(calm('novaria', (x) => (x.player.region = 'rural')), 'meet')).toBe(0.7)
    expect(lifeEventWeight(calm('novaria', (x) => (x.player.region = 'rural')), 'home_deal')).toBe(1.5)
    expect(lifeEventWeight(calm('novaria'), 'meet')).toBe(1)
  })
})

describe('自分から選ぶ人生の行動（rules §15.11）', () => {
  test('引っ越すと300かかり、人脈が2割減り（切り捨て）、地域が変わる。持ち家があると引っ越せない', () => {
    const s = calm('novaria', (x) => ((x.player.cash = 5000), (x.player.network = 37)))
    const moved = act(s, lifeAction('move', 'city'))
    expect(moved.player.cash).toBe(4700)
    expect(moved.player.network).toBe(37 - Math.floor(37 * 0.2))
    expect(moved.player.region).toBe('city')
    expect(errorCode(s, lifeAction('move', 'suburb'))).toBe('SAME_REGION')
    expect(errorCode(s, lifeAction('move', 'moon'))).toBe('UNKNOWN_REGION')
    expect(errorCode(moved, lifeAction('move', 'rural'))).toBe('ALREADY_DONE')
    expect(errorCode(act(s, { type: 'TOWN_ACTION', tileId: 5, op: 'buy' }), lifeAction('move', 'city'))).toBe('TILE_OWNED')
    expect(errorCode(calm('novaria', (x) => (x.player.cash = 299)), lifeAction('move', 'city'))).toBe('INSUFFICIENT_CASH')
    expect(errorCode(s, lifeAction('teleport'))).toBe('UNKNOWN_ACTION')
    // Next turn the action is available again
    expect(errorCode(advance(decide(moved, 'passive')), lifeAction('move', 'rural'))).not.toBe('ALREADY_DONE')
  })

  test('選択待ちの出来事がある間は、人生の行動はできない', () => {
    expect(errorCode(withEvent(calm('novaria'), 'illness'), lifeAction('checkup'))).toBe('DECISION_PENDING')
  })

  test('出会いを探すと50かかり、大きな出来事が起きなければ必ず「出会い」になる', () => {
    let meets = 0
    for (let i = 0; i < 120; i++) {
      const s = act(calm('novaria', (x) => ((x.personalRng = new Rng(i * 104729 + 3).state), (x.player.cash = 500))), lifeAction('seek_partner'))
      expect(s.player.cash).toBe(450)
      const next = advance(s)
      const d = next.player.decision
      if (d?.kind !== 'event') continue
      if (d.eventId === 'meet') meets++
      else expect(['big', 'mega']).toContain(LIFE_EVENTS[d.eventId!].size)
    }
    expect(meets).toBeGreaterThan(60)
    const dating = calm('novaria', (x) => (x.player.partner = { status: 'dating', since: 20, income: 0, personId: 'sou', type: 'local' }))
    expect(errorCode(dating, lifeAction('seek_partner'))).toBe('ACTION_UNAVAILABLE')
    expect(errorCode(calm('novaria', (x) => (x.age = 60)), lifeAction('seek_partner'))).toBe('ACTION_UNAVAILABLE')
  })

  test('一緒に暮らそうと言う：交際1ターン以上で300、成功率は min(95%, 60% + 5%×対人)', () => {
    expect(proposeChance({ finance: 1, tech: 1, social: 2 })).toBeCloseTo(0.7)
    expect(proposeChance({ finance: 1, tech: 1, social: 10 })).toBeCloseTo(0.95)
    const fresh = calm('novaria', (x) => (x.player.partner = { status: 'dating', since: 20, income: 0, personId: 'sou', type: 'local' }))
    expect(errorCode(fresh, lifeAction('propose'))).toBe('ACTION_UNAVAILABLE')
    let wins = 0
    const n = 400
    // The income range is the partner type's (rules §19.3).
    const kinds = [
      { personId: 'sou', type: 'local', min: 150, max: 300 },
      { personId: 'rena', type: 'venture', min: 100, max: 500 },
      { personId: 'saku', type: 'steady', min: 250, max: 350 },
    ] as const
    for (let i = 0; i < n; i++) {
      const kind = kinds[i % 3]
      const s = calm('novaria', (x) => {
        x.age = 26
        x.player.cash = 1000
        x.player.partner = { status: 'dating', since: 23, income: 0, personId: kind.personId, type: kind.type }
        x.personalRng = new Rng(i * 7349 + 11).state
      })
      const asked = act(s, lifeAction('propose'))
      expect(asked.player.cash).toBe(700)
      const next = advance(asked)
      expect(next.lastReport!.propose).not.toBeNull()
      if (next.lastReport!.propose!.success) {
        wins++
        const p = next.player.partner!
        expect(p.status).toBe('living')
        expect(p).toMatchObject({ personId: kind.personId, type: kind.type })
        expect(p.income % 10).toBe(0)
        expect(p.income).toBeGreaterThanOrEqual(kind.min)
        expect(p.income).toBeLessThanOrEqual(kind.max)
      } else {
        // Refused: still dating; proposing waits one turn
        expect(next.player.partner!.status).toBe('dating')
        next.player.decision = null
        expect(errorCode(next, lifeAction('propose'))).toBe('ACTION_UNAVAILABLE')
        const later = advance(next)
        later.player.decision = null
        later.player.cash = 1000 // the wait is the point here, not the turn's money
        if (later.player.partner?.status === 'dating') expect(errorCode(later, lifeAction('propose'))).toBeNull()
      }
    }
    expect(Math.abs(wins / n - 0.7)).toBeLessThan(0.07)
  })

  test('健診を受けると100かかり、2回の時間進行のあいだ入院の重み×0.3・費用×0.5', () => {
    const s = act(calm('novaria', (x) => (x.player.cash = 1000)), lifeAction('checkup'))
    expect(s.player.cash).toBe(900)
    expect(lifeEventWeight(s, 'illness')).toBeCloseTo(0.3)
    const sick = withEvent(s, 'illness')
    expect(choose(sick, 'rest').player.cash).toBe(900 - 200)
    expect(choose(sick, 'work').player.cash).toBe(900 - 350)
    let t = advance(s)
    t.player.decision = null
    expect(lifeEventWeight(t, 'illness')).toBeCloseTo(0.3)
    t = advance(t)
    expect(lifeEventWeight(t, 'illness')).toBe(1)
  })

  test('運動を続けている間は毎ターン90かかり、入院・事故の重み×0.6。やめると戻る', () => {
    const s = act(calm('novaria'), lifeAction('exercise', 'start'))
    expect(errorCode(s, lifeAction('exercise', 'stop'))).toBe('ALREADY_DONE')
    expect(lifeEventWeight(s, 'illness')).toBeCloseTo(0.6)
    expect(lifeEventWeight(s, 'accident')).toBeCloseTo(0.6)
    const next = advance(s)
    const t = next.lastReport!
    expect(t.exerciseCost).toBe(60)
    expect(next.player.cash).toBe(
      s.player.cash + t.salary + t.sideIncome + t.dividends - t.livingCost - t.interest - 60,
    )
    expect(next.player.exerciseTurns).toBe(1)
    next.player.decision = null
    expect(errorCode(next, lifeAction('exercise', 'start'))).toBe('ACTION_UNAVAILABLE')
    const stopped = act(next, lifeAction('exercise', 'stop'))
    expect(lifeEventWeight(stopped, 'illness')).toBe(1)
    expect(advance(stopped).lastReport!.exerciseCost).toBe(0)
  })

  test('同じ出来事は1回の人生で2回まで、前に起きてから2回の時間進行のあいだは起きない', () => {
    for (const seed of seeds) {
      const s = playToEnd(createGame(seed))
      const byId = new Map<string, number[]>()
      for (const e of s.player.lifeEvents) byId.set(e.eventId, [...(byId.get(e.eventId) ?? []), e.age])
      for (const ages of byId.values()) {
        expect(ages.length).toBeLessThanOrEqual(2)
        if (ages.length === 2) expect(ages[1] - ages[0]).toBeGreaterThan(6)
      }
      expect(s.player.lifeEvents.every((e) => e.optionId !== null)).toBe(true)
    }
  })

  test('人生の行動をしても、世界の系列と個人用乱数の回数は変わらない', () => {
    const lively = (s: GameState) => {
      let next = activeStrategy(s)
      for (const a of [lifeAction('checkup'), lifeAction('seek_partner'), lifeAction('propose'), lifeAction('exercise', 'start')]) {
        const r = applyAction(next, a)
        if (r.ok) next = r.state
      }
      if (next.age === 29) {
        const r = applyAction(next, lifeAction('move', next.player.region === 'city' ? 'rural' : 'city'))
        if (r.ok) next = r.state
      }
      return next
    }
    for (const seed of seeds.slice(0, 10)) {
      expect(worldTrace(createGame(seed, 'b'), lively)).toEqual(worldTrace(createGame(seed, 'a')))
      let s = createGame(seed)
      while (!s.finished) {
        s = lively(decide(s, 'passive'))
        const r = new Rng(s.personalRng)
        for (let i = 0; i < PERSONAL_DRAWS_PER_TURN; i++) r.next()
        s = advance(s)
        expect(s.personalRng).toBe(r.state)
      }
    }
  })
})

describe('つながり：旗と線（rules §15.12）', () => {
  const flagsOf = (s: GameState) => s.player.flags.map((f) => f.id)

  test('旗が呼んだ出来事に足す一言は、つながりのある組み合わせのすべてに、それだけにある', () => {
    const pairs = new Set([...LINK_WEIGHTS, ...LINE_ONLY_LINKS].map((l) => `${l.eventId}:${l.flag}`))
    expect(new Set(Object.keys(LINK_BODY_TEXT))).toEqual(pairs)
  })

  test('師に学ぶと旗が立ち、副業が話題に・起業の誘いの重みが2倍になる', () => {
    const s = choose(withEvent(calm('novaria', (x) => (x.age = 30)), 'mentor'), 'change')
    expect(s.player.flags).toContainEqual({ id: 'mentored', age: 30, eventId: 'mentor' })
    expect(lifeEventWeight(s, 'side_hit')).toBe(2)
    expect(lifeEventWeight(s, 'startup_invite')).toBe(2)
    expect(lifeEventWeight(choose(withEvent(calm('novaria'), 'mentor'), 'decline'), 'side_hit')).toBe(1)
  })

  test('どの旗が出来事を呼んだかが記録され、結果画面の線になる', () => {
    let s = choose(withEvent(calm('novaria', (x) => (x.age = 28)), 'mentor'), 'change')
    s.player.plan = { ...s.player.plan, side: 2, work: 6 }
    s.player.skills.tech = 5
    const hit = withEvent(s, 'side_hit')
    expect(hit.player.decision!.links).toEqual(['mentored'])
    // As the engine records it when drawn
    hit.age = 34
    const from = { age: 28, eventId: 'mentor' as const, actionId: null }
    hit.player.lifeEvents.push({ eventId: 'side_hit', age: 34, optionId: null, links: ['mentored'], origins: { mentored: from } })
    const after = choose(hit, 'continue')
    expect(lifeLinks(after)).toEqual([
      { flag: 'mentored', from, to: { kind: 'event', age: 34, eventId: 'side_hit', optionId: 'continue' } },
    ])
    // The chain goes on: continuing raises side_buzz, which makes a big hit 3× as likely
    expect(flagsOf(after)).toContain('side_buzz')
    expect(lifeEventWeight(after, 'mega_hit')).toBe(3)
  })

  test('ふつうに遊ぶと、旗に呼ばれた出来事の記録は実際に立った旗だけを指す', () => {
    let linked = 0
    for (const seed of seeds) {
      const s = playToEnd(createGame(seed), (x) => {
        const r = applyAction(x, lifeAction('exercise', 'start'))
        return r.ok ? r.state : x
      })
      for (const l of lifeLinks(s)) {
        expect(l.from.age).toBeLessThanOrEqual(l.to.age)
        linked++
      }
      expect(flagsOf(s)).toContain('fit')
    }
    expect(linked).toBeGreaterThan(0)
  })

  test('店を開くと shopkeeper：評判1.5以上で常連×2、閉めた後も店の話×2', () => {
    let s = openShop(calm('novaria', (x) => (x.player.cash = 5000)), 'diner')
    expect(flagsOf(s)).toContain('shopkeeper')
    expect(lifeEventWeight(s, 'regulars')).toBe(1)
    s.player.shops[0].reputation = 1.5
    expect(lifeEventWeight(s, 'regulars')).toBe(2)
    s = closeShopAt(s)
    expect(lifeEventWeight(s, 'shop_offer')).toBe(2)
  })

  test('うまい話を見抜くと、次の2回の時間進行で引き抜きの確率が1.5倍', () => {
    const s = choose(withEvent(calm('novaria', (x) => ((x.player.cash = 5000), (x.player.skills.finance = 6), (x.player.network = 40))), 'scam'), 'expose')
    expect(s.player.network).toBe(45)
    expect(offerChance(s.player)).toBeCloseTo((45 / 400) * 1.5)
    let t = advance(s)
    t.player.decision = null
    expect(offerChance(t.player)).toBeCloseTo((t.player.network / 400) * 1.5)
    t = advance(t)
    expect(offerChance(t.player)).toBeCloseTo(t.player.network / 400)
  })

  test('親を看ると遺産の重みが2倍。一緒に暮らしていれば、対人に関係なく分担を選べる', () => {
    const base = calm('novaria', (x) => (x.age = 50))
    expect(lifeEventWeight(choose(withEvent(base, 'care'), 'self'), 'inherit')).toBe(2)
    expect(withEvent(base, 'care').player.decision!.options.find((o) => o.id === 'share')!.available).toBe(false)
    const living = calm('novaria', (x) => ((x.age = 50), (x.player.partner = { status: 'living', since: 30, income: 200, personId: 'sou', type: 'local' })))
    expect(withEvent(living, 'care').player.decision!.options.find((o) => o.id === 'share')!.available).toBe(true)
  })

  test('地方・都心に2回の時間進行住むと旗が立ち、引っ越すと効かなくなる', () => {
    let s = calm('novaria', (x) => ((x.player.region = 'rural'), (x.player.cash = 5000)))
    s = advance(s)
    s.player.decision = null
    expect(activeFlags(s.player).has('local_roots')).toBe(false)
    s = advance(s)
    s.player.decision = null
    expect(activeFlags(s.player).has('local_roots')).toBe(true)
    expect(lifeEventWeight(s, 'home_deal')).toBe(1.5 * 2)
    const moved = act(s, lifeAction('move', 'city'))
    expect(activeFlags(moved.player).has('local_roots')).toBe(false)
    expect(flagsOf(moved)).toContain('local_roots') // the record stays
  })

  test('一緒に暮らしていると引っ越しの費用が1.5倍', () => {
    const s = calm('novaria', (x) => ((x.player.cash = 5000), (x.player.partner = { status: 'living', since: 20, income: 200, personId: 'sou', type: 'local' })))
    expect(moveCost(s)).toBe(450)
    expect(act(s, lifeAction('move', 'city')).player.cash).toBe(4550)
  })

  test('出資が×6で当たると angel：人脈+10、人脈50未満でも次の出資の成功率+3%', () => {
    let s = choose(withEvent(calm('novaria', (x) => ((x.player.cash = 2000), (x.player.network = 10))), 'startup_invite', 0.5, 0.01), 'invest')
    for (let i = 0; i < 3; i++) {
      s.player.decision = null
      s = advance(s)
    }
    expect(s.lastReport!.investment!.multiplier).toBe(6)
    expect(flagsOf(s)).toContain('angel')
    expect(s.player.network).toBeGreaterThanOrEqual(10)
    expect(lifeEventWeight(s, 'startup_invite')).toBe(2)
    s.player.decision = null
    s.player.cash = 5000
    s.player.network = 0
    expect(choose(withEvent(s, 'startup_invite'), 'invest').player.investment!.chances).toEqual({ big: 0.13, small: 0.28 })
  })

  test('運動を2回の時間進行続けると fit。やめた後も2回、入院の重み×0.8', () => {
    let s = act(calm('novaria'), lifeAction('exercise', 'start'))
    for (let i = 0; i < 2; i++) {
      s = advance(s)
      s.player.decision = null
    }
    expect(flagsOf(s)).toContain('fit')
    s = act(s, lifeAction('exercise', 'stop'))
    expect(lifeEventWeight(s, 'illness')).toBeCloseTo(0.8)
    for (let i = 0; i < 2; i++) {
      s = advance(s)
      s.player.decision = null
    }
    expect(lifeEventWeight(s, 'illness')).toBe(1)
  })
})

describe('Fable §15 レビューの再発防止', () => {
  test('副業の権利を売る額は出来事が起きた時点で決まり、選ぶ前に配分を変えても動かない', () => {
    const s = withEvent(
      calm('novaria', (x) => {
        x.player.skills.tech = 6
        x.player.plan = { work: 7, study: 2, network: 0, side: 1, shop: 0, studyFocus: 'tech' }
      }),
      'side_hit',
    )
    // 1 h × (10 + 6 × 6) = 46 a year → X = 46 × 4
    expect(s.player.decision!.amount).toBe(184)
    const gamed = act(s, { type: 'SET_PLAN', plan: { work: 0, study: 0, network: 0, side: 10, studyFocus: 'tech' } })
    expect(choose(gamed, 'sell').player.cash).toBe(s.player.cash + 184)
  })

  test('師のもとで伸びる能力は、出来事が起きた時点の学習対象で決まる', () => {
    const s = withEvent(calm('novaria'), 'mentor')
    const focus = s.player.plan.studyFocus
    const other = focus === 'finance' ? 'social' : 'finance'
    const switched = act(s, { type: 'SET_PLAN', plan: { ...s.player.plan, studyFocus: other } })
    const after = choose(switched, 'change')
    expect(after.player.skills[focus]).toBe(s.player.skills[focus] + 2)
    expect(after.player.skills[other]).toBe(s.player.skills[other])
  })

  test('出資の隠れた乱数は、選ぶ前の決定にも、選んだ後の画面用データにも出ない', () => {
    for (const seed of seeds) {
      let s = createGame(seed)
      while (!s.finished) {
        s = advance(decide(s, 'active'))
        if (s.player.decision?.kind === 'event') {
          expect(Object.keys(s.player.decision)).not.toContain('hiddenRoll')
          expect(JSON.stringify(s.player.decision)).not.toContain(String(s.player.eventRoll))
        }
      }
    }
  })

  test('出会いを探しても会えない状況（到達年齢が60歳以上・出会いが2回済み）では受け付けない', () => {
    expect(errorCode(calm('novaria', (x) => (x.age = 57)), lifeAction('seek_partner'))).toBe('ACTION_UNAVAILABLE')
    const twice = calm('novaria', (x) => {
      x.age = 41
      x.player.lifeEvents = [
        { eventId: 'meet', age: 23, optionId: 'friends', links: [], origins: {} },
        { eventId: 'meet', age: 32, optionId: 'friends', links: [], origins: {} },
      ]
    })
    expect(errorCode(twice, lifeAction('seek_partner'))).toBe('ACTION_UNAVAILABLE')
    const recent = calm('novaria', (x) => {
      x.age = 26
      x.player.lifeEvents = [{ eventId: 'meet', age: 23, optionId: 'friends', links: [], origins: {} }]
    })
    expect(errorCode(recent, lifeAction('seek_partner'))).toBe('ACTION_UNAVAILABLE')
  })

  test('出会いを探したターンは、大が引かれても候補がなければ「出会い」になる', () => {
    let checked = 0
    for (let i = 0; i < 300; i++) {
      const s = act(
        calm('novaria', (x) => {
          x.player.cash = 500
          x.player.turnsSinceBigEvent = 20 // big chance 30%
          // Every big and mega event out of reach: each already happened twice
          x.player.lifeEvents = LIFE_EVENT_IDS.filter((id) => LIFE_EVENTS[id].size !== 'small').flatMap((id) => [
            { eventId: id, age: 14, optionId: 'x', links: [], origins: {} },
            { eventId: id, age: 17, optionId: 'x', links: [], origins: {} },
          ])
          x.personalRng = new Rng(i * 15485863 + 7).state
        }),
        lifeAction('seek_partner'),
      )
      const d = advance(s).player.decision
      if (d?.kind !== 'event') continue
      expect(d.eventId).toBe('meet')
      checked++
    }
    expect(checked).toBeGreaterThan(200)
  })

  test('65歳以上では副業が話題になっても独立は選べない', () => {
    const s = withEvent(
      calm('novaria', (x) => {
        x.age = 68
        x.player.skills.tech = 6
        x.player.plan = { work: 0, study: 0, network: 0, side: 10, shop: 0, studyFocus: 'tech' }
      }),
      'side_hit',
    )
    expect(s.player.decision!.options.find((o) => o.id === 'independent')!.available).toBe(false)
  })

  test('ランダムな行動を続けても不変条件が保たれ、入力の state は書き換えられない', () => {
    const deepFreeze = <T,>(o: T): T => {
      if (o && typeof o === 'object' && !Object.isFrozen(o)) {
        Object.freeze(o)
        for (const v of Object.values(o)) deepFreeze(v)
      }
      return o
    }
    const assets = ['home', 'pc', 'diner', 'grocery', 'online_shop', 'classroom', 'inn', 'home_service', 'food_truck']
    for (let g = 0; g < 60; g++) {
      const rng = new Rng(g * 2654435761 + 1)
      const pick = <T,>(xs: readonly T[]) => xs[rng.int(xs.length)]
      let s = createGame(`fuzz-${g}`)
      while (!s.finished) {
        for (let k = 0; k < 6; k++) {
          const hours = [0, 0, 0, 0, 0]
          for (let h = 0; h < 10; h++) hours[rng.int(5)]++
          const candidates: Action[] = [
            { type: 'BUY_ASSET', assetId: pick(assets) },
            { type: 'SELL_ASSET', assetId: pick(assets) },
            { type: 'BUY_LOTTERY', stake: pick([10, 30, 100]) },
            {
              type: 'TOWN_ACTION',
              tileId: rng.int(36),
              op: pick(['buy', 'sell', 'live', 'rent', 'stop_rent', 'repair', 'shop', 'close_shop']),
              shopId: pick(assets),
            },
            { type: 'SET_PORTFOLIO', weights: { ...allIn(pick([...INDUSTRY_IDS, 'cash'])), cash: pick([0, 50, 100]) } },
            { type: 'SET_PLAN', plan: { work: hours[0], study: hours[1], network: hours[2], side: hours[3], shop: hours[4], studyFocus: pick(['finance', 'tech', 'social']) } },
            lifeAction(pick(['move', 'seek_partner', 'propose', 'checkup', 'exercise']), pick(['city', 'suburb', 'rural', 'start', 'stop'])),
            { type: 'CHANGE_JOB', jobId: pick(['engineer', 'analyst', 'sales', 'rnd', 'planning', 'clerk']) },
          ]
          if (s.player.decision) {
            const o = pick(s.player.decision.options)
            candidates.push({ type: 'RESOLVE_DECISION', optionId: o.id, jobId: o.jobId, personId: o.personId })
          }
          const frozen = deepFreeze(structuredClone(s))
          const r = applyAction(frozen, pick(candidates))
          if (r.ok) s = r.state
        }
        while (s.player.decision) {
          const o = s.player.decision.options.find((x) => x.available)!
          const r = applyAction(s, { type: 'RESOLVE_DECISION', optionId: o.id, jobId: o.jobId })
          s = r.ok ? r.state : act(s, { type: 'RESOLVE_DECISION', optionId: s.player.decision.options.filter((x) => x.available).at(-1)!.id })
        }
        s = advance(s)
        const p = s.player
        const plan = p.plan
        expect(plan.work + plan.study + plan.network + plan.side + plan.shop).toBe(10)
        expect(Number.isInteger(p.cash)).toBe(true)
        for (const id of INDUSTRY_IDS) {
          expect(Number.isInteger(p.costBasis[id]) && p.costBasis[id] >= 0).toBe(true)
          if (p.holdings[id] === 0) expect(p.costBasis[id]).toBe(0)
          expect(Number.isInteger(s.world.prices[id]) && s.world.prices[id] >= 1).toBe(true)
        }
        expect(p.network).toBeGreaterThanOrEqual(0)
        expect(p.network).toBeLessThanOrEqual(100)
        expect(p.shops.length).toBeLessThanOrEqual(3)
        for (const shop of p.shops) {
          const r = SHOPS[shop.shopId].reputation
          expect(shop.reputation).toBeGreaterThanOrEqual(r.min)
          expect(shop.reputation).toBeLessThanOrEqual(r.max)
          expect(shop.staff >= 0 && shop.staff <= 2).toBe(true)
        }
        if (p.shops.length === 0) expect(plan.shop).toBe(0)
        const report = s.lastReport!
        for (const r of report.shops) expect(Number.isInteger(r.profit)).toBe(true)
        expect(Number.isFinite(netWorth(s))).toBe(true)
      }
    }
  })
})

describe('人生の記録の区分', () => {
  // Every land's district names (rules §21.2): a life born by the sea logs 「港のマスを買った」.
  const rivalLines = new Set(
    LAND_IDS.flatMap((land) =>
      (Object.keys(DISTRICTS) as (keyof typeof DISTRICTS)[]).flatMap((d) => [
        rivalBoughtLine(d, false, land),
        ...(['new_station', 'new_route', 'new_spring'] as const).map((site) => rivalBoughtLine(d, true, site)),
        rivalShopOpenedLine(d, land),
      ]),
    ),
  )
  test('前兆の結末・時代の流れと転換・ライバルの動きは world、自分の選択や暮らしは self', () => {
    let worlds = 0
    for (const seed of seeds) {
      const s = playToEnd(createGame(seed))
      for (const e of s.lifeLog) {
        // The rival's moves happen around the player (rules §20.2.3)
        const isWorld = /年前の「|^時代の流れ「|^時代の転換「|の段階に入った$|の結末を見ないまま/.test(e.text) || rivalLines.has(e.text)
        expect(e.kind).toBe(isWorld ? 'world' : 'self')
        if (isWorld) worlds++
      }
      expect(s.lifeLog[0].kind).toBe('self')
    }
    expect(worlds).toBeGreaterThan(0)
  })
})

describe('職場の人間関係と投資話の二つ目の道（rules §15.7.5、F-5）', () => {
  test('部署を変えると、次の1ターンだけ仕事の稼ぎが0.9倍', () => {
    const base = calm('novaria')
    const s = choose(withEvent(base, 'workplace'), 'transfer')
    const full = salaryAt(base, 'clerk', 0)
    const next = advance(s)
    expect(next.lastReport!.salary).toBe(Math.floor((full * 9) / 10) * 3)
    expect(next.player.modifiers).toEqual([])
  })

  test('投資話に乗ると −X。隠れた乱数が0.2未満なら X×1.5 が戻り、結末が記録に残る', () => {
    for (const [roll, back] of [[0.1, true], [0.5, false]] as const) {
      const s = withEvent(calm('novaria', (x) => (x.player.cash = 2000)), 'scam', 0.5, roll)
      s.player.lifeEvents.push({ eventId: 'scam', age: s.age, optionId: null, links: [], origins: {} })
      const x = s.player.decision!.amount!
      expect(x).toBe(600)
      expect(JSON.stringify(s.player.decision)).not.toContain(String(roll))
      const after = choose(s, 'bite')
      expect(after.player.cash).toBe(2000 - x + (back ? Math.floor((x * 15) / 10) : 0))
      expect(after.player.lifeEvents.at(-1)!.outcome).toBe(back ? 'win' : 'lose')
      expect(after.lifeLog.at(-1)!.text).toBe(LIFE_EVENT_TEXT.scam.outcomes![back ? 'win' : 'lose'](x))
      expect(after.player.eventRoll).toBeNull()
    }
  })

  test('投資話に乗って戻ってくるのは約2割', () => {
    let wins = 0
    const n = 400
    for (let i = 0; i < n; i++) {
      const s = withEvent(calm('novaria', (x) => (x.player.cash = 2000)), 'scam', 0.5, new Rng(i * 31337 + 5).next())
      if (choose(s, 'bite').player.cash > 2000 - 600) wins++
    }
    expect(Math.abs(wins / n - 0.2)).toBeLessThan(0.06)
  })
})

describe('テクノロジー株と都心の値の見直し（rules §7・§15.11、F-3・F-9）', () => {
  test('テクノロジーは基礎成長+4%・変動幅22%、ノヴァリアでは上乗せ+2%で+6%', () => {
    expect(industryParams('solania', 'tech').baseGrowth).toBeCloseTo(0.04, 10)
    expect(industryParams('solania', 'tech').volatility).toBeCloseTo(0.22, 10)
    expect(industryParams('novaria', 'tech').baseGrowth).toBeCloseTo(0.06, 10)
  })
})

describe('出会いと健診の線（rules §15.12、F-2）', () => {
  /** Advances with personal seeds until the life event drawn is `eventId`; null if none of `tries` seeds does. */
  function advanceUntil(s: GameState, eventId: LifeEventId, tries = 3000): GameState | null {
    for (let i = 0; i < tries; i++) {
      const x = structuredClone(s)
      x.personalRng = new Rng(i * 2654435761 + 17).state
      const n = advance(x)
      if (n.player.decision?.kind === 'event' && n.player.decision.eventId === eventId) return n
    }
    return null
  }
  const entry = (eventId: LifeEventId, age: number, optionId: string) => ({ eventId, age, optionId, links: [], origins: {} })
  /** Dating since 35 after a second meeting; the first partner was met at 23. */
  const secondPartner = () =>
    calm('novaria', (x) => {
      x.age = 38
      x.player.cash = 2000
      x.player.turnsSinceBigEvent = 20
      x.player.partner = { status: 'dating', since: 35, income: 0, personId: 'sou', type: 'local' }
      x.player.lifeEvents = [entry('meet', 23, 'date'), entry('move_in', 26, 'part'), entry('meet', 35, 'date')]
      x.player.flags = [{ id: 'met', age: 23, eventId: 'meet' }]
    })

  test('出会いで交際を始めると旗 met が立つ。友人のままなら立たない', () => {
    const s = calm('novaria', (x) => (x.age = 26))
    expect(choose(withEvent(s, 'meet'), 'date').player.flags).toContainEqual({ id: 'met', age: 26, eventId: 'meet' })
    expect(choose(withEvent(s, 'meet'), 'friends').player.flags.map((f) => f.id)).not.toContain('met')
  })

  test('一緒に暮らす話は今の相手との出会いから線がつながり、重みは変わらない', () => {
    const s = secondPartner()
    expect(lifeEventWeight(s, 'move_in')).toBe(1)
    const n = advanceUntil(s, 'move_in')
    expect(n).not.toBeNull()
    expect(n!.player.decision!.links).toEqual(['met'])
    const after = choose(n!, 'live')
    expect(lifeLinks(after)).toContainEqual({
      flag: 'met',
      from: { age: 35, eventId: 'meet', actionId: null },
      to: { kind: 'event', age: 41, eventId: 'move_in', optionId: 'live' },
    })
  })

  test('一緒に暮らそうと言って成功すると、出会いからの線の終点になる。断られたら線はない', () => {
    let won = 0
    let lost = 0
    for (let i = 0; i < 60; i++) {
      const s = act(
        calm('novaria', (x) => {
          Object.assign(x, secondPartner())
          x.player.turnsSinceBigEvent = 0
          x.personalRng = new Rng(i * 7919 + 5).state
        }),
        lifeAction('propose'),
      )
      const n = advance(s)
      const links = lifeLinks(n).filter((l) => l.to.kind === 'action')
      if (n.lastReport!.propose!.success) {
        expect(links).toEqual([
          { flag: 'met', from: { age: 35, eventId: 'meet', actionId: null }, to: { kind: 'action', age: 41, actionId: 'propose' } },
        ])
        won++
      } else {
        expect(links).toEqual([])
        lost++
      }
    }
    expect(won).toBeGreaterThan(0)
    expect(lost).toBeGreaterThan(0)
  })

  test('健診の効き目がある間の入院は旗 checked を立て、健診から線がつながる', () => {
    const s = act(calm('novaria', (x) => ((x.age = 30), (x.player.cash = 2000), (x.player.turnsSinceBigEvent = 20))), lifeAction('checkup'))
    expect(lifeEventDecision(s, 'illness', 0.5).links).toEqual(['checked'])
    expect(lifeEventDecision(calm('novaria'), 'illness', 0.5).links ?? []).toEqual([])
    const n = advanceUntil(s, 'illness')
    expect(n).not.toBeNull()
    expect(n!.player.flags).toContainEqual({ id: 'checked', age: 30, eventId: null, actionId: 'checkup' })
    expect(n!.player.decision!.costMultiplier).toBe(0.5)
    const after = choose(n!, n!.player.decision!.options[0].id)
    expect(lifeLinks(after)).toContainEqual({
      flag: 'checked',
      from: { age: 30, eventId: null, actionId: 'checkup' },
      to: { kind: 'event', age: 33, eventId: 'illness', optionId: n!.player.decision!.options[0].id },
    })
  })

  test('健診の効き目がある間の入院は、選択肢の説明の額も実際に引かれる額も半分', () => {
    const s = act(calm('novaria', (x) => (x.player.cash = 2000)), lifeAction('checkup'))
    const d = lifeEventDecision(s, 'illness', 0.5)
    for (const o of LIFE_EVENTS.illness.options) {
      const paid = s.player.cash - choose(withEvent(s, 'illness'), o.id).player.cash
      const text = LIFE_EVENT_TEXT.illness.options[o.id].description(0, d.costMultiplier)
      expect(text).toContain(`−${paid.toLocaleString('ja-JP')}万Cr`)
      expect(LIFE_EVENT_TEXT.illness.options[o.id].description(0)).toContain(`−${(paid * 2).toLocaleString('ja-JP')}万Cr`)
    }
  })

  test('健診の効き目が切れた後の入院には線がない', () => {
    let s = act(calm('novaria', (x) => ((x.player.cash = 2000), (x.player.turnsSinceBigEvent = 20))), lifeAction('checkup'))
    for (let i = 0; i < 2; i++) {
      s = advance(s)
      s.player.decision = null
    }
    const n = advanceUntil(s, 'illness')
    expect(n).not.toBeNull()
    expect(n!.player.decision!.links ?? []).toEqual([])
    expect(lifeLinks(n!).filter((l) => l.flag === 'checked')).toEqual([])
  })
})

describe('健康の記録（rules §15.12、F-6）', () => {
  test('運動したターン数はやめても積み上がり、健診の回数も数える', () => {
    let s = act(calm('novaria', (x) => (x.player.cash = 5000)), lifeAction('exercise', 'start'))
    s = act(s, lifeAction('checkup'))
    expect(s.player.health).toEqual({ exerciseTurns: 0, checkups: 1, illnesses: 0, accidents: 0 })
    const step = () => {
      s = advance(s)
      s.player.decision = null
    }
    step()
    step()
    s = act(s, lifeAction('exercise', 'stop'))
    step()
    s = act(s, lifeAction('exercise', 'start'))
    step()
    expect(s.player.health.exerciseTurns).toBe(3)
    expect(s.player.exerciseTurns).toBe(1)
  })

  test('入院とけがの回数は、起きた出来事の数と同じ', () => {
    for (const seed of seeds) {
      const end = playToEnd(createGame(seed))
      const count = (id: LifeEventId) => end.player.lifeEvents.filter((e) => e.eventId === id).length
      expect(end.player.health.illnesses).toBe(count('illness'))
      expect(end.player.health.accidents).toBe(count('accident'))
    }
  })
})

describe('達成の年齢（f1 C-6）', () => {
  test('一緒に暮らし始めた達成は、選んだ時点の年齢で記録され、時間を進めても変わらない', () => {
    const s = calm('novaria', (x) => {
      x.age = 50
      x.player.partner = { status: 'dating', since: 44, income: 0, personId: 'sou', type: 'local' }
    })
    const lived = choose(withEvent(s, 'move_in'), 'live')
    expect(lived.milestones).toContainEqual({ id: 'partner', age: 50 })
    expect(advance(lived).milestones.filter((m) => m.id === 'partner')).toEqual([{ id: 'partner', age: 50 }])
  })

  test('持ち家の達成は、住んだ時点の年齢で記録される（家を譲られたときも）', () => {
    const bought = act(calm('novaria', (x) => ((x.age = 32), (x.player.cash = 5000))), { type: 'TOWN_ACTION', tileId: 1, op: 'buy' })
    expect(bought.milestones.map((m) => m.id)).not.toContain('home_owner')
    const lived = act(bought, { type: 'TOWN_ACTION', tileId: 1, op: 'live' })
    expect(lived.milestones).toContainEqual({ id: 'home_owner', age: 32 })
    const deal = choose(withEvent(calm('novaria', (x) => ((x.age = 41), (x.player.cash = 5000))), 'home_deal'), 'buy')
    expect(deal.milestones).toContainEqual({ id: 'home_owner', age: 41 })
    expect(advance(deal).milestones.filter((m) => m.id === 'home_owner')).toEqual([{ id: 'home_owner', age: 41 }])
  })
})

describe('町のマス目（rules §16.1〜16.4）', () => {
  const town = (tileId: number, op: string): Action => ({ type: 'TOWN_ACTION', tileId, op })
  // Tile ids from TOWN_LAYOUT: 0 outskirts, 1 homes, 2 shops, 3 station, 4 factory, 5 vacant, 7 homes
  const rich = (patch: (s: GameState) => void = () => {}) =>
    calm('novaria', (x) => {
      x.age = 32
      x.player.cash = 20000
      patch(x)
    })
  /** Advances without letting a life event or decision get in the way. */
  const step = (s: GameState) => {
    const n = advance(s)
    n.player.decision = null
    return n
  }

  test('36マスで、区画のマス数は駅前4・商店街6・住宅地10・工場6・郊外6・空き地4', () => {
    const count = (d: string) => TOWN_LAYOUT.filter((x) => x === d).length
    expect(TOWN_LAYOUT).toHaveLength(36)
    expect([count('station'), count('shops'), count('homes'), count('factory'), count('outskirts'), count('vacant')]).toEqual([
      4, 6, 10, 6, 6, 4,
    ])
  })

  test('区画の値段は floor(基準 × 建設・不動産の株価/100 × 国家の生活費倍率 × 地域の持ち家の倍率)', () => {
    const s = calm('verdia', (x) => (x.world.prices.construction = 137))
    // Integer arithmetic: base × 137 × 1.2 / 100. Tile 1 (homes) has nothing next to it that moves its traffic.
    expect(tilePrice(s, 1)).toBe(Math.floor((1200 * 137 * 12) / 1000))
    expect(districtPrice(s, 'station')).toBe(Math.floor((2500 * 137 * 12) / 1000))
    expect(districtPrice(s, 'vacant', 'city')).toBe(Math.floor((400 * 137 * 12 * 15) / 10000))
    expect(districtPrice(s, 'homes', 'rural')).toBe(Math.floor((1200 * 137 * 12 * 6) / 10000))
  })

  test('買うと現金が値段だけ減り、傷み20（空き地は0）・使っていないマスとして持つ', () => {
    const s = rich((x) => (x.world.town.listed = [1, 5]))
    const a = act(s, town(1, 'buy'))
    expect(a.player.cash).toBe(20000 - tilePrice(s, 1))
    expect(a.player.tiles).toEqual([{ tileId: 1, boughtAge: 32, price: tilePrice(s, 1), damage: 20, use: 'none' }])
    expect(act(a, town(5, 'buy')).player.tiles[1]).toMatchObject({ tileId: 5, damage: 0 })
  })

  test('マスの数に上限はない。持っているマス・存在しないマス・お金の足りないマスは拒否され、状態は変わらない（rules §20.2.2）', () => {
    let s = rich()
    for (const id of [1, 5, 0, 7]) s = act(s, town(id, 'buy'))
    expect(s.player.tiles).toHaveLength(4)
    const snapshot = structuredClone(s)
    expect(errorCode(s, town(1, 'buy'))).toBe('ALREADY_OWNED')
    expect(errorCode(s, town(36, 'buy'))).toBe('UNKNOWN_TILE')
    expect(errorCode(s, town(-1, 'buy'))).toBe('UNKNOWN_TILE')
    expect(errorCode(s, town(1.5, 'buy'))).toBe('UNKNOWN_TILE')
    expect(errorCode(s, town(1, 'paint'))).toBe('UNKNOWN_OP')
    expect(errorCode(s, town(13, 'sell'))).toBe('NOT_OWNED')
    expect(errorCode(calm('novaria', (x) => (x.player.cash = 100)), town(1, 'buy'))).toBe('INSUFFICIENT_CASH')
    expect(s).toEqual(snapshot)
  })

  test('買ったターンには売れない。次のターンからは floor(評価額 × 0.95) で売れる', () => {
    const a = act(rich(), town(1, 'buy'))
    expect(errorCode(a, town(1, 'sell'))).toBe('JUST_BOUGHT')
    const b = step(a)
    b.world.prices.construction = 151
    const tile = b.player.tiles[0]
    const value = Math.floor((tilePrice(b, 1) * (200 - tile.damage)) / 200)
    const sold = act(b, town(1, 'sell'))
    expect(sold.player.cash).toBe(b.player.cash + Math.floor((value * 95) / 100))
    expect(sold.player.tiles).toEqual([])
  })

  test('住むと生活費が0.75倍。住み替えは100かかり、前のマスは空き家に戻る。空き地には住めない', () => {
    let s = calm('verdia', (x) => ((x.player.cash = 20000), (x.age = 32)))
    s = act(act(s, town(1, 'buy')), town(1, 'live'))
    expect(livingTile(s.player)).toEqual(s.player.tiles[0])
    // verdia living 1.2: floor(200 × 1.2 × 0.75) = 180 a year
    expect(step(s).lastReport!.livingCost).toBe(180 * 3)
    s = act(s, town(7, 'buy'))
    const moved = act(s, town(7, 'live'))
    expect(moved.player.cash).toBe(s.player.cash - 100)
    expect(moved.player.tiles.map((t) => t.use)).toEqual(['none', 'live'])
    expect(errorCode(moved, town(7, 'live'))).toBe('ACTION_UNAVAILABLE')
    expect(errorCode(act(moved, town(5, 'buy')), town(5, 'live'))).toBe('NO_BUILDING')
  })

  test('住んでいたマスを売ると借家に戻り、生活費の割引もなくなる', () => {
    const s = step(act(act(rich(), town(1, 'buy')), town(1, 'live')))
    const sold = act(s, town(1, 'sell'))
    expect(livingTile(sold.player)).toBeNull()
    expect(step(sold).lastReport!.livingCost).toBe(200 * 3)
  })

  test('貸すと次の時間進行から、前のターンの値段と傷みで floor(値段 × 6% × (1 − 傷み/200)) の家賃が入る（年2%、rules §20.2.1）', () => {
    const s = act(act(rich(), town(3, 'buy')), town(3, 'rent'))
    const price = tilePrice(s, 3)
    const n = step(s)
    // Damage 20 at the start of the turn: rent = price × 6/100 × 180/200
    const rent = Math.floor((price * 6 * 180) / 20000)
    expect(n.lastReport!.town.rent).toBe(rent)
    expect(n.lastReport!.town.tiles[0]).toMatchObject({ tileId: 3, rent, damageBefore: 20, damageAfter: 28, priceBefore: price })
    expect(n.lastReport!.town.tiles[0].priceAfter).toBe(tilePrice(n, 3))
    // Accounting: the rent is part of the turn's cash
    const r = n.lastReport!
    expect(n.player.cash).toBe(
      s.player.cash + r.salary + r.pension + r.sideIncome + r.dividends + r.partnerIncome + rent - r.livingCost - r.interest,
    )
    expect(step(act(n, town(3, 'stop_rent'))).lastReport!.town.rent).toBe(0)
  })

  test('住んでいるマスは貸せず、貸しているマスには住めない。空き地は貸せない', () => {
    const s = act(act(act(rich(), town(1, 'buy')), town(1, 'live')), town(7, 'buy'))
    expect(errorCode(s, town(1, 'rent'))).toBe('ACTION_UNAVAILABLE')
    expect(errorCode(act(s, town(7, 'rent')), town(7, 'live'))).toBe('ACTION_UNAVAILABLE')
    expect(errorCode(s, town(7, 'stop_rent'))).toBe('ACTION_UNAVAILABLE')
    expect(errorCode(act(s, town(5, 'buy')), town(5, 'rent'))).toBe('NO_BUILDING')
  })

  test('建物のあるマスは時間進行ごとに傷み+8（上限100）、空き地は傷まない。直すと floor(値段 × 傷み/500) で0に戻る', () => {
    let s = act(act(rich(), town(1, 'buy')), town(5, 'buy'))
    for (let i = 0; i < 11; i++) s = step(s)
    expect(s.player.tiles.map((t) => t.damage)).toEqual([100, 0])
    const cost = Math.floor((tilePrice(s, 1) * 100) / 500)
    expect(repairCost(s, s.player.tiles[0])).toBe(cost)
    const fixed = act(s, town(1, 'repair'))
    expect(fixed.player.cash).toBe(s.player.cash - cost)
    expect(fixed.player.tiles[0].damage).toBe(0)
    expect(errorCode(fixed, town(1, 'repair'))).toBe('ACTION_UNAVAILABLE')
    expect(errorCode(fixed, town(5, 'repair'))).toBe('ACTION_UNAVAILABLE')
  })

  test('マスの売買・住む・貸すで、世界の系列（株価・景気・出来事）と個人用乱数の回数は変わらない', () => {
    for (const seed of seeds.slice(0, 10)) {
      let plain = createGame(seed)
      let busy = createGame(seed)
      busy.player.cash = 30000
      plain.player.cash = 30000
      for (let turn = 0; turn < 20 && !plain.finished; turn++) {
        for (const a of [town(1, 'buy'), town(1, 'live'), town(3, 'buy'), town(3, 'rent'), town(3, 'repair'), town(3, 'sell')]) {
          const r = applyAction(busy, a)
          if (r.ok) busy = r.state
        }
        plain = advance(decide(plain, 'passive'))
        busy = advance(decide(busy, 'passive'))
        expect(worldSeries(busy)).toEqual(worldSeries(plain))
        expect(busy.personalRng).toBe(plain.personalRng)
      }
    }
  })
})

describe('幸せの4本柱（rules §17）', () => {
  const plan = (work: number, study: number, network: number, side = 0) => ({ work, study, network, side, shop: 0, studyFocus: 'tech' })
  /** One advance from a calm state with the given plan; decisions are cleared so nothing else moves the pillars. */
  const turn = (patch: (s: GameState) => void, p = plan(8, 2, 0)) => {
    const s = act(calm('novaria', patch), { type: 'SET_PLAN', plan: p })
    return advance(s)
  }

  test('健康70・やりがい50・つながり40から始まり、20歳の値が記録の最初に入る', () => {
    const s = createGame('pillars-1')
    expect(s.player.pillars).toEqual({ health: 70, purpose: 50, bonds: 40 })
    expect(s.player.pillarHistory).toEqual([{ health: 70, purpose: 50, bonds: 40 }])
  })

  test('40歳以上・働きすぎ・運動・住宅地に住む：健康 −2 −4 +3 +1、やりがい −2 −3、つながり −4', () => {
    const n = turn(
      (x) => {
        x.age = 44
        x.player.exercising = true
        x.player.cash = 9000
        x.player.tiles = [{ tileId: 1, boughtAge: 40, price: 1200, damage: 20, use: 'live' }]
      },
      plan(9, 1, 0),
    )
    const r = n.lastReport!.pillars
    expect(r.steps).toEqual([
      { pillar: 'health', amount: -2, reason: 'age40' },
      { pillar: 'health', amount: -4, reason: 'overwork' },
      { pillar: 'health', amount: 3, reason: 'exercising' },
      { pillar: 'health', amount: 1, reason: 'livesQuiet' },
      { pillar: 'purpose', amount: -2, reason: 'always' },
      { pillar: 'purpose', amount: -3, reason: 'overworkNoPromotion' },
      { pillar: 'bonds', amount: -4, reason: 'overwork' },
    ])
    expect(r.after).toEqual({ health: 48, purpose: 45, bonds: 36 })
    expect(n.player.pillarHistory.at(-1)).toEqual(r.after)
  })

  test('学び・交際・人と過ごす時間：やりがい −2 +3、つながり +2 +2、地元の相手で +2。何もなければ やりがい −2・つながり −2', () => {
    const n = turn((x) => (x.player.partner = { status: 'dating', since: 20, income: 0, personId: 'sou', type: 'local' }), plan(6, 2, 2))
    expect(n.lastReport!.pillars.steps).toEqual([
      { pillar: 'purpose', amount: -2, reason: 'always' },
      { pillar: 'purpose', amount: 3, reason: 'learning' },
      { pillar: 'bonds', amount: 2, reason: 'dating' },
      { pillar: 'bonds', amount: 2, reason: 'networkTime' },
      { pillar: 'bonds', amount: 2, reason: 'partnerLocal' },
    ])
    expect(turn(() => {}, plan(8, 1, 1)).lastReport!.pillars.steps).toEqual([
      { pillar: 'purpose', amount: -2, reason: 'always' },
      { pillar: 'bonds', amount: -2, reason: 'otherwise' },
    ])
  })

  test('店の時間4以上か副業3以上で、打ち込むものがある やりがい +1', () => {
    const reasons = (n: GameState) => n.lastReport!.pillars.steps.filter((x) => x.pillar === 'purpose').map((x) => x.reason)
    const side = turn((x) => (x.player.skills.tech = 4), plan(7, 0, 0, 3))
    expect(reasons(side)).toEqual(['always', 'learning', 'devoted'])
    expect(side.lastReport!.pillars.steps).toContainEqual({ pillar: 'purpose', amount: 1, reason: 'devoted' })
    const shop = openShop(calm('novaria', (x) => (x.player.cash = 5000)), 'diner')
    const shopTurn = advance(act(shop, { type: 'SET_PLAN', plan: { ...plan(6, 0, 0), shop: 4 } }))
    expect(reasons(shopTurn)).toEqual(['always', 'learning', 'devoted'])
    expect(reasons(turn((x) => (x.player.skills.tech = 4), plan(8, 0, 0, 2)))).toEqual(['always', 'learning'])
  })

  test('昇進 +6、失業中 −6、65歳以降で仕事以外の時間がすべて0なら やりがい −3', () => {
    const promoted = turn((x) => (x.player.careerPoints = 19), plan(8, 0, 2))
    expect(promoted.lastReport!.promotedTo).toBe(1)
    expect(promoted.lastReport!.pillars.steps).toContainEqual({ pillar: 'purpose', amount: 6, reason: 'promoted' })
    const jobless = turn((x) => (x.player.jobId = 'unemployed'), plan(8, 0, 2))
    expect(jobless.lastReport!.pillars.steps).toContainEqual({ pillar: 'purpose', amount: -6, reason: 'unemployed' })
    const idle = turn((x) => (x.age = 68), plan(10, 0, 0))
    expect(idle.lastReport!.pillars.steps).toContainEqual({ pillar: 'purpose', amount: -3, reason: 'retiredIdle' })
  })

  test('柱は 0〜100 で切られる', () => {
    const low = turn((x) => ((x.age = 62), (x.player.pillars = { health: 3, purpose: 1, bonds: 2 })), plan(10, 0, 0))
    expect(low.player.pillars).toEqual({ health: 0, purpose: 0, bonds: 0 })
    const high = turn((x) => ((x.player.careerPoints = 19), (x.player.pillars = { health: 99, purpose: 97, bonds: 99 })), plan(6, 2, 2))
    expect(high.player.pillars.purpose).toBe(100)
  })

  test('出来事の選択肢で柱が動く（rules §17.2 の注）', () => {
    const cases: [LifeEventId, string, Partial<Record<'health' | 'purpose' | 'bonds', number>>][] = [
      ['illness', 'rest', { health: -10 }],
      ['illness', 'work', { health: -10 }],
      ['accident', 'heal', { health: -8 }],
      ['accident', 'rush', { health: -8 }],
      ['care', 'self', { bonds: 8, health: -5 }],
      ['care', 'facility', { bonds: -3 }],
      ['meet', 'date', { bonds: 5 }],
      ['move_in', 'live', { bonds: 10 }],
      ['move_in', 'part', { bonds: -10 }],
      ['workplace', 'endure', { purpose: -5 }],
      ['workplace', 'transfer', { purpose: 3 }],
      ['mentor', 'change', { purpose: 10 }],
      ['side_hit', 'continue', { purpose: 8 }],
      ['regulars', 'cherish', { bonds: 5 }],
      ['mentor', 'decline', {}],
    ]
    for (const [eventId, optionId, moved] of cases) {
      const s = withEvent(
        calm('novaria', (x) => {
          x.player.cash = 5000
          x.player.partner = { status: 'dating', since: 14, income: 0, personId: 'sou', type: 'local' }
          x.player.shops = [{ shopId: 'diner', openedAge: 20, reputation: 1, tileId: SHOP_TILE, staff: 0, family: 0 }]
        }),
        eventId,
      )
      const after = choose(s, optionId).player.pillars
      for (const id of ['health', 'purpose', 'bonds'] as const) {
        expect(after[id] - s.player.pillars[id], `${eventId}:${optionId} ${id}`).toBe(moved[id] ?? 0)
      }
    }
  })

  test('健康で入院の重みが変わる：20未満 ×2.5、40未満 ×1.5、70以上 ×0.8', () => {
    const at = (health: number) => lifeEventWeight(calm('novaria', (x) => (x.player.pillars.health = health)), 'illness')
    expect([at(19), at(20), at(39), at(40), at(69), at(70)]).toEqual([2.5, 1.5, 1.5, 1, 1, 0.8])
  })

  test('健康30未満では仕事の稼ぎが0.9倍', () => {
    const weak = turn((x) => (x.player.pillars.health = 29), plan(8, 2, 0))
    const fine = turn((x) => (x.player.pillars.health = 30), plan(8, 2, 0))
    expect(weak.lastReport!.salary).toBe(Math.floor((fine.lastReport!.salary / 3) * 0.9 + 1e-9) * 3)
  })

  test('つながり60以上で出会い・師・起業の誘い・店の話が ×1.5、25未満で出会いが ×0.5', () => {
    const at = (bonds: number, id: LifeEventId) => lifeEventWeight(calm('novaria', (x) => (x.player.pillars.bonds = bonds)), id)
    for (const id of ['meet', 'mentor', 'startup_invite', 'shop_offer'] as const) expect(at(60, id)).toBe(1.5)
    expect([at(59, 'meet'), at(24, 'meet'), at(25, 'meet'), at(60, 'illness')]).toEqual([1, 0.5, 1, 1])
  })

  test('やりがい75以上は、昇進に要る仕事時間が1割少ない（切り捨て）', () => {
    // 主任 needs 20; with purpose 75 it needs 18: 10 + 8 hours reach it
    expect(turn((x) => ((x.player.careerPoints = 10), (x.player.pillars.purpose = 75)), plan(8, 2, 0)).lastReport!.promotedTo).toBe(1)
    expect(turn((x) => ((x.player.careerPoints = 10), (x.player.pillars.purpose = 74)), plan(8, 2, 0)).lastReport!.promotedTo).toBeNull()
  })

  test('燃え尽きは、やりがい25未満・65歳未満・会社員のときだけ候補になる', () => {
    const ctx = (patch: (s: GameState) => void) => {
      const s = calm('novaria', patch)
      return LIFE_EVENTS.burnout.condition({
        ...{ age: s.age, isCompany: s.player.jobId !== 'unemployed', pillars: s.player.pillars },
      } as Parameters<(typeof LIFE_EVENTS)['burnout']['condition']>[0])
    }
    expect(ctx((x) => (x.player.pillars.purpose = 24))).toBe(true)
    expect(ctx((x) => (x.player.pillars.purpose = 25))).toBe(false)
    expect(ctx((x) => ((x.player.pillars.purpose = 10), (x.age = 65)))).toBe(false)
    expect(ctx((x) => ((x.player.pillars.purpose = 10), (x.player.jobId = 'unemployed')))).toBe(false)
  })

  test('燃え尽き：休むと 0.7倍・やりがい+15・健康+5、続けると健康−10、転職を考えると誘いが1つ届く（人脈20以上）', () => {
    const s = withEvent(calm('novaria', (x) => ((x.player.pillars.purpose = 20), (x.player.skills.tech = 5))), 'burnout')
    const rest = choose(s, 'rest')
    expect(rest.player.pillars).toMatchObject({ purpose: 35, health: 55 })
    expect(rest.player.modifiers).toContainEqual({ target: 'work', multiplier: 0.7, turnsLeft: 1 })
    expect(choose(s, 'endure').player.pillars.health).toBe(40)
    expect(s.player.decision!.options.find((o) => o.id === 'change')!.available).toBe(false)
    const known = withEvent(calm('novaria', (x) => ((x.player.pillars.purpose = 20), (x.player.skills.tech = 5), (x.player.network = 20))), 'burnout')
    const changed = choose(known, 'change')
    expect(changed.player.pillars.purpose).toBe(30)
    expect(changed.player.decision).toMatchObject({ kind: 'offer', jobId: 'engineer' })
    expect(act(changed, { type: 'RESOLVE_DECISION', optionId: 'accept', jobId: 'engineer' }).player.jobId).toBe('engineer')
  })

  test('結果画面：健康・やりがい・つながりは一生の平均（切り捨て）と、75／55／35 の区切りの称号', () => {
    const s = calm('novaria')
    s.player.pillarHistory = [
      { health: 80, purpose: 55, bonds: 35 },
      { health: 71, purpose: 54, bonds: 34 },
    ]
    expect(lifeScores(s).pillars).toEqual({
      health: { average: 75, title: '生涯すこやか' },
      purpose: { average: 54, title: '淡々と務めた' },
      bonds: { average: 34, title: 'ひとりの時間が長かった' },
    })
  })

  test('どの遊び方でも、柱は常に 0〜100 の整数で、記録は 20〜80 歳の21個', () => {
    for (const seed of seeds.slice(0, 20)) {
      for (const style of ['passive', 'active'] as const) {
        const end = playToEnd(createGame(seed), (x) => decide(x, style))
        expect(end.player.pillarHistory).toHaveLength(21)
        for (const p of end.player.pillarHistory) {
          for (const v of Object.values(p)) expect(Number.isInteger(v) && v >= 0 && v <= 100).toBe(true)
        }
      }
    }
  })
})

describe('蓄えから払う（rules §20.1）', () => {
  /** Savings of 100 tech and 100 energy shares, policy tech 50 / energy 25 / cash 25, and little cash. */
  const saver = (cash = 100, portfolio: Record<string, number> | null = { tech: 50, energy: 25, construction: 0, consumer: 0, cash: 25 }) =>
    calm('novaria', (x) => {
      x.player.cash = cash
      x.player.holdings = { tech: 100, energy: 100, construction: 0, consumer: 0 }
      x.player.costBasis = { tech: 100 * x.world.prices.tech, energy: 100 * x.world.prices.energy, construction: 0, consumer: 0 }
      x.player.portfolio = portfolio as GameState['player']['portfolio']
      x.world.town.listed = [SHOP_TILE] // for sale at its price
    })
  const sold = (a: GameState, b: GameState) => ({ tech: a.player.holdings.tech - b.player.holdings.tech, energy: a.player.holdings.energy - b.player.holdings.energy })

  test('現金が足りないマスの購入は、方針の割合に沿って株を売って払い、現金はマイナスにならない', () => {
    const s = saver()
    const price = tilePrice(s, SHOP_TILE)
    expect(price).toBeGreaterThan(s.player.cash)
    const n = act(s, { type: 'TOWN_ACTION', tileId: SHOP_TILE, op: 'buy' })
    const q = sold(s, n)
    const pr = s.world.prices
    const rate = tradeFeeRate(s)
    const fee = (id: 'tech' | 'energy') => Math.floor(pr[id] * q[id] * rate + 1e-9)
    // Accounting: cash + sales − fees − price
    expect(n.player.cash).toBe(s.player.cash + pr.tech * q.tech - fee('tech') + pr.energy * q.energy - fee('energy') - price)
    expect(n.player.cash).toBeGreaterThanOrEqual(0)
    // No more than needed: a share less of each would not have been enough
    expect(n.player.cash).toBeLessThan(pr.tech + pr.energy)
    // Tech 50 : energy 25 by value, within a share
    expect(Math.abs(pr.tech * q.tech - 2 * pr.energy * q.energy)).toBeLessThanOrEqual(pr.tech + 2 * pr.energy)
    expect(n.player.holdings.construction).toBe(0)
    // The cost basis shrinks with the shares
    expect(n.player.costBasis.tech).toBe(100 * pr.tech - Math.floor((100 * pr.tech * q.tech) / 100))
  })

  test('画面に出す「蓄えから出す額と手数料」は、実際に売った額と同じ', () => {
    const s = saver()
    const price = tilePrice(s, SHOP_TILE)
    const draw = savingsDraw(s, price)!
    const n = act(s, { type: 'TOWN_ACTION', tileId: SHOP_TILE, op: 'buy' })
    const q = sold(s, n)
    expect(draw.drawn).toBe(s.world.prices.tech * q.tech + s.world.prices.energy * q.energy)
    expect(n.player.cash).toBe(s.player.cash + draw.drawn - draw.fee - price)
    expect(savingsDraw(s, s.player.cash)).toEqual({ sales: [], drawn: 0, fee: 0 })
  })

  test('現金で足りるときは株を売らない', () => {
    const s = saver(5000)
    const n = act(s, { type: 'TOWN_ACTION', tileId: SHOP_TILE, op: 'buy' })
    expect(n.player.holdings).toEqual(s.player.holdings)
  })

  test('方針がない（または持つ業種の割合が 0）なら、持っている額の割合で売る', () => {
    const s = saver(100, null)
    const n = act(s, { type: 'TOWN_ACTION', tileId: SHOP_TILE, op: 'buy' })
    const q = sold(s, n)
    const pr = s.world.prices
    expect(q.tech).toBeGreaterThan(0)
    expect(q.energy).toBeGreaterThan(0)
    expect(Math.abs(pr.tech * q.tech - pr.energy * q.energy)).toBeLessThanOrEqual(pr.tech + pr.energy)
  })

  test('現金と株を合わせても足りなければ INSUFFICIENT_CASH で、状態は変わらない', () => {
    const s = saver(100)
    s.player.holdings = { tech: 1, energy: 0, construction: 0, consumer: 0 }
    s.player.costBasis = { tech: s.world.prices.tech, energy: 0, construction: 0, consumer: 0 }
    const before = structuredClone(s)
    expect(errorCode(s, { type: 'TOWN_ACTION', tileId: SHOP_TILE, op: 'buy' })).toBe('INSUFFICIENT_CASH')
    expect(savingsDraw(s, tilePrice(s, SHOP_TILE))).toBeNull()
    expect(s).toEqual(before)
  })

  test('店を開く・マスを直すときも蓄えから払える', () => {
    const s = saver(0)
    s.player.tiles = [{ tileId: SHOP_TILE, boughtAge: s.age - 3, price: 1500, damage: 60, use: 'none' }]
    const fixed = act(s, { type: 'TOWN_ACTION', tileId: SHOP_TILE, op: 'repair' })
    expect(fixed.player.tiles[0].damage).toBe(0)
    expect(fixed.player.holdings.tech).toBeLessThan(100)
    const opened = act(fixed, { type: 'TOWN_ACTION', tileId: SHOP_TILE, op: 'shop', shopId: 'diner' })
    expect(opened.player.shops[0]?.shopId).toBe('diner')
    expect(opened.player.cash).toBeGreaterThanOrEqual(0)
    expect(opened.player.holdings.tech).toBeLessThan(fixed.player.holdings.tech)
  })
})

describe('株の運用方針（rules §18）', () => {
  type W = Record<string, number>
  const weights = (w: W): W => ({ tech: 0, energy: 0, construction: 0, consumer: 0, cash: 0, ...w })
  const setPortfolio = (s: GameState, w: W) => act(s, { type: 'SET_PORTFOLIO', weights: weights(w) })
  /** Trading fee at finance 2: max(0, 1% − 0.1% × 2) = 0.8% of the amount, floored (rules §7.1). */
  const fee = (amount: number) => Math.floor((amount * 8) / 1000)
  /** Investable money: max(0, stocks + cash − a year of living cost) (rules §18.1, R-12). */
  const investableOf = (s: GameState) => Math.max(0, stockValue(s) + s.player.cash - annualLivingCost(s))

  test('手元の備えは年の生活費1年分、運用に回す額は max(0, 株＋現金−備え)（R-12）', () => {
    const s = calm('novaria', (x) => {
      x.player.cash = 5000
      x.player.holdings.tech = 4
    })
    expect(cashReserve(s)).toBe(annualLivingCost(s))
    expect(investable(s)).toBe(4 * s.world.prices.tech + 5000 - annualLivingCost(s))
    // Cash below the reserve counts against the stocks: the policy will sell to refill it.
    const short = calm('novaria', (x) => {
      x.player.cash = 10
      x.player.holdings.tech = 40
    })
    expect(investable(short)).toBe(40 * short.world.prices.tech + 10 - annualLivingCost(short))
    const poor = calm('novaria', (x) => (x.player.cash = 10))
    expect(investable(poor)).toBe(0)
  })

  test('はじめは方針がなく（現金100%）、時間を進めても株は動かない', () => {
    const s = createGame('portfolio-0')
    expect(s.player.portfolio).toBeNull()
    const n = advance(decide(s, 'passive'))
    expect(n.player.holdings).toEqual(s.player.holdings)
    expect(n.lastReport?.portfolio).toBeNull()
  })

  test('10%刻みでない・合計が100でない・業種が欠ける・知らない業種・負の割合は INVALID_WEIGHTS で、状態は変わらない', () => {
    const s = calm('novaria', (x) => (x.player.cash = 10000))
    const bad: W[] = [
      weights({ tech: 55, cash: 45 }),
      weights({ tech: 50, cash: 40 }),
      { tech: 50, energy: 0, construction: 0, cash: 50 },
      { ...weights({ tech: 50, cash: 50 }), gold: 0 },
      weights({ tech: 110, cash: -10 }),
      weights({ tech: 49.5, cash: 50.5 }),
    ]
    for (const w of bad) {
      const r = applyAction(s, { type: 'SET_PORTFOLIO', weights: w })
      expect(r.ok).toBe(false)
      if (!r.ok) expect(r.error.code).toBe('INVALID_WEIGHTS')
    }
    expect(s.player.portfolio).toBeNull()
  })

  test('選択待ちの出来事がある間は方針を変えられない', () => {
    const s = withEvent(calm('novaria', (x) => (x.player.cash = 10000)), 'illness')
    expect(errorCode(s, { type: 'SET_PORTFOLIO', weights: weights({ tech: 100 }) })).toBe('DECISION_PENDING')
  })

  test('方針を出したその場で、運用に回す額×割合の株数まで手数料込みで買う（生活費1年分は手元に残す）', () => {
    const s = calm('novaria', (x) => (x.player.cash = 10000))
    const money = investableOf(s)
    const p = s.world.prices
    const qTech = Math.floor(Math.floor((money * 50) / 100) / p.tech)
    const qEnergy = Math.floor(Math.floor((money * 30) / 100) / p.energy)
    const n = setPortfolio(s, { tech: 50, energy: 30, cash: 20 })
    expect(n.player.holdings).toEqual({ tech: qTech, energy: qEnergy, construction: 0, consumer: 0 })
    const spent = p.tech * qTech + fee(p.tech * qTech) + p.energy * qEnergy + fee(p.energy * qEnergy)
    expect(n.player.cash).toBe(10000 - spent)
    expect(n.player.cash).toBeGreaterThanOrEqual(annualLivingCost(s))
    expect(n.player.costBasis.tech).toBe(p.tech * qTech)
    expect(n.player.portfolio).toEqual(weights({ tech: 50, energy: 30, cash: 20 }))
  })

  test('売りを先に行い、その代金で買う：現金がなくても乗り換えられ、備えの分は現金に残る', () => {
    const s = calm('novaria', (x) => {
      x.player.holdings.tech = 100
      x.player.costBasis.tech = 100 * x.world.prices.tech
      x.player.cash = 0
    })
    const p = s.world.prices
    const money = investableOf(s)
    expect(money).toBe(100 * p.tech - annualLivingCost(s))
    const n = setPortfolio(s, { energy: 100 })
    expect(n.player.holdings.tech).toBe(0)
    expect(n.player.costBasis.tech).toBe(0)
    const afterSell = 100 * p.tech - fee(100 * p.tech)
    // The target is floor(money / price), but the sale's fee leaves less: buy what the cash covers with its fee.
    let q = Math.floor(money / p.energy)
    while (q > 0 && p.energy * q + fee(p.energy * q) > afterSell) q--
    expect(n.player.holdings.energy).toBe(q)
    expect(n.player.cash).toBe(afterSell - p.energy * q - fee(p.energy * q))
    expect(n.player.cash).toBeGreaterThanOrEqual(0)
  })

  test('現金が備えを下回ると、その分を方針の割合に沿って売って埋める', () => {
    const s = calm('novaria', (x) => {
      x.player.holdings.tech = 60
      x.player.holdings.energy = 60
      x.player.cash = 0
    })
    const p = s.world.prices
    const money = 60 * p.tech + 60 * p.energy - annualLivingCost(s)
    const n = setPortfolio(s, { tech: 50, energy: 50 })
    const keep = { tech: Math.floor(Math.floor(money / 2) / p.tech), energy: Math.floor(Math.floor(money / 2) / p.energy) }
    expect(n.player.holdings).toEqual({ ...keep, construction: 0, consumer: 0 })
    const sold = (60 - keep.tech) * p.tech
    const soldEnergy = (60 - keep.energy) * p.energy
    expect(n.player.cash).toBe(sold - fee(sold) + soldEnergy - fee(soldEnergy))
  })

  test('ターン結果の refill は、備えを埋めるために現金に戻した額：min(整えた後の現金, 備え) − 整える前の現金', () => {
    // Retired at 71 with no cash: the pension does not cover the living cost, so the policy sells to refill.
    const old = setPortfolio(
      calm('novaria', (x) => {
        x.age = 71
        x.player.jobId = 'unemployed'
        x.player.holdings.tech = 200
        x.player.cash = 0
      }),
      { tech: 100 },
    )
    const n = advance(old)
    const r = n.lastReport!.portfolio!
    const p = n.world.prices
    const cashBeforeTrades = n.player.cash + r.trades.reduce((sum, t) => sum + t.quantity * p[t.industryId] + t.fee, 0)
    expect(cashBeforeTrades).toBeLessThan(annualLivingCost(n))
    expect(r.refill).toBeGreaterThan(0)
    expect(r.refill).toBe(Math.min(n.player.cash, annualLivingCost(n)) - cashBeforeTrades)
    // With the reserve already there, nothing is a refill.
    const rich = setPortfolio(calm('novaria', (x) => (x.player.cash = 20000)), { tech: 50, cash: 50 })
    expect(advance(rich).lastReport!.portfolio!.refill).toBe(0)
  })

  test('現金がマイナスで株を売っても埋まらないときは、全部売り、買わない', () => {
    const s = calm('novaria', (x) => {
      x.player.holdings.tech = 100
      x.player.costBasis.tech = 100 * x.world.prices.tech
      x.player.cash = -1000000
    })
    const p = s.world.prices
    const n = setPortfolio(s, { tech: 50, energy: 50 })
    expect(n.player.holdings).toEqual({ tech: 0, energy: 0, construction: 0, consumer: 0 })
    const sold = 100 * p.tech
    expect(n.player.cash).toBe(-1000000 + sold - fee(sold))
  })

  test('時間進行の最後に、その回の価格・収支の後の額で整え、ターン結果に売買と手数料を出す', () => {
    // Study tech, so finance (and the fee rate) stays at 2 through the turn
    const s = setPortfolio(calm('novaria', (x) => ((x.player.cash = 20000), (x.player.plan.studyFocus = 'tech'))), { tech: 60, consumer: 40 })
    const without = structuredClone(s)
    without.player.portfolio = null
    // Rebalancing is the last step and draws no random number: the turn is otherwise the same.
    const b = advance(without)
    const a = advance(s)
    expect(b.lastReport?.portfolio).toBeNull()
    const money = investableOf(b)
    const p = b.world.prices
    const target = {
      tech: Math.floor(Math.floor((money * 60) / 100) / p.tech),
      consumer: Math.floor(Math.floor((money * 40) / 100) / p.consumer),
    }
    expect(a.player.holdings.tech).toBe(target.tech)
    expect(a.player.holdings.consumer).toBe(target.consumer)
    const trades = (['tech', 'consumer'] as const)
      .map((id) => ({ industryId: id, quantity: target[id] - b.player.holdings[id] }))
      .filter((t) => t.quantity !== 0)
      // Sells come first in the report too.
      .sort((x, y) => Math.sign(x.quantity) - Math.sign(y.quantity))
      .map((t) => ({ ...t, fee: fee(Math.abs(t.quantity) * p[t.industryId]) }))
    expect(a.lastReport?.portfolio?.trades).toEqual(trades)
    const fees = trades.reduce((sum, t) => sum + t.fee, 0)
    expect(a.lastReport?.portfolio?.fee).toBe(fees)
    const flow = trades.reduce((sum, t) => sum - t.quantity * p[t.industryId], 0)
    expect(a.player.cash).toBe(b.player.cash + flow - fees)
  })

  test('80歳になる最後の時間進行では整えない（手数料だけかかるため）', () => {
    let s = createGame('portfolio-last')
    while (s.age + 3 < 80) s = advance(decide(s, 'passive'))
    s = setPortfolio(decide(s, 'passive'), { tech: 50, energy: 50 })
    const held = s.player.holdings
    const last = advance(s)
    expect(last.finished).toBe(true)
    expect(last.lastReport?.portfolio).toBeNull()
    expect(last.player.holdings).toEqual(held)
  })

  test('方針をどう決めても、世界の出来事と株価の系列は変わらない', () => {
    const start = createGame('portfolio-world')
    const techAll = (s: GameState) => (s.player.portfolio ? s : setPortfolio(s, { tech: 100 }))
    let turn = 0
    const switching = (s: GameState) => setPortfolio(s, turn++ % 2 ? { energy: 50, cash: 50 } : { consumer: 30, construction: 70 })
    expect(worldTrace(start, techAll)).toEqual(worldTrace(start))
    expect(worldTrace(start, switching)).toEqual(worldTrace(start))
  })

  test('同じシード・同じ方針なら同じ結果になる', () => {
    const perTurn = (s: GameState) => setPortfolio(s, { tech: 40, energy: 20, cash: 40 })
    const x = playToEnd(createGame('portfolio-same'), perTurn)
    const y = playToEnd(createGame('portfolio-same'), perTurn)
    expect(y).toEqual(x)
  })

  test('どんな方針でも、整えで現金が0未満にならず、保有数は0以上の整数', () => {
    const rng = new Rng(1818)
    const keys = ['tech', 'energy', 'construction', 'consumer', 'cash']
    const randomWeights = (): W => {
      const w = weights({})
      for (let i = 0; i < 10; i++) w[keys[Math.floor(rng.next() * keys.length)]] += 10
      return w
    }
    for (const seed of seeds.slice(0, 15)) {
      let s = createGame(seed)
      while (!s.finished) {
        s = decide(s, 'active')
        const before = s.player.cash
        s = act(s, { type: 'SET_PORTFOLIO', weights: randomWeights() })
        if (before >= 0) expect(s.player.cash).toBeGreaterThanOrEqual(0)
        s = advance(s)
        const report = s.lastReport?.portfolio
        if (report && report.trades.some((t) => t.quantity > 0)) expect(s.player.cash).toBeGreaterThanOrEqual(0)
        for (const id of INDUSTRY_IDS) {
          expect(Number.isInteger(s.player.holdings[id])).toBe(true)
          expect(s.player.holdings[id]).toBeGreaterThanOrEqual(0)
        }
        expect(Number.isInteger(s.player.cash)).toBe(true)
      }
    }
  })
})

describe('出会いを「人を選ぶ」形にする（rules §19）', () => {
  /** The meeting in front of the player, with the given roll picking the people. */
  const meeting = (patch: (s: GameState) => void = () => {}, roll = 0.5) => withEvent(calm('novaria', patch), 'meet', roll)
  const people = (s: GameState) => s.player.decision!.options.filter((o) => o.personId).map((o) => o.personId!)
  const date = (s: GameState, personId: string) => act(s, { type: 'RESOLVE_DECISION', optionId: 'date', personId })
  const rolls = Array.from({ length: 50 }, (_, i) => (i + 0.5) / 50)

  test('好みは既定で「こだわらない」。好みを変えても国・生まれ・能力・乱数は同じ', () => {
    const base = createGame('pref-1')
    expect(base.player.partnerPreference).toBe('any')
    for (const partnerPreference of ['men', 'women', 'any'] as const) {
      const s = createGame('pref-1', 'pref-1', { partnerPreference })
      expect(s.player.partnerPreference).toBe(partnerPreference)
      expect({ ...s, player: { ...s.player, partnerPreference: 'any' } }).toEqual(base)
    }
  })

  test('候補は型ごとに1人ずつ、地元・挑戦・安定の順に3人。「今は誰とも」も選べる', () => {
    for (const roll of rolls) {
      const s = meeting(() => {}, roll)
      expect(people(s).map((id) => PEOPLE[id].type)).toEqual(['local', 'venture', 'steady'])
      expect(s.player.decision!.options.at(-1)).toEqual({ id: 'friends', available: true })
    }
  })

  test('好みが男性・女性なら候補はその性別だけ。こだわらないなら両方が出る', () => {
    for (const [pref, gender] of [['men', 'man'], ['women', 'woman']] as const) {
      for (const roll of rolls) {
        const s = meeting((x) => (x.player.partnerPreference = pref), roll)
        expect(people(s)).toHaveLength(3)
        for (const id of people(s)) expect(PEOPLE[id].gender).toBe(gender)
      }
    }
    const genders = new Set(rolls.flatMap((roll) => people(meeting(() => {}, roll)).map((id) => PEOPLE[id].gender)))
    expect(genders).toEqual(new Set(['man', 'woman']))
    // Every person of the preferred gender can be offered.
    const offered = new Set(rolls.flatMap((roll) => people(meeting(() => {}, roll))))
    expect(offered).toEqual(new Set(PERSON_IDS))
  })

  test('人を選ぶと交際が始まり、相手の名前と型が残り、その人は二度と候補に出ない', () => {
    const s = meeting((x) => (x.age = 26))
    const [, venture] = people(s)
    const n = date(s, venture)
    expect(n.player.partner).toMatchObject({ status: 'dating', since: 26, personId: venture, type: 'venture' })
    expect(n.player.pastPartners).toEqual([venture])
    expect(n.player.pillars.bonds - s.player.pillars.bonds).toBe(5)
    expect(n.lifeLog.at(-1)!.text).toContain(PEOPLE[venture].name)
    const parted = structuredClone(n)
    parted.player.partner = null
    for (const roll of rolls) expect(people(withEvent(parted, 'meet', roll))).not.toContain(venture)
  })

  test('会う人を指定しない・候補にいない人は UNKNOWN_OPTION。「今は誰とも」は人脈 +3', () => {
    const s = meeting((x) => (x.player.partnerPreference = 'men'))
    expect(errorCode(s, { type: 'RESOLVE_DECISION', optionId: 'date' })).toBe('UNKNOWN_OPTION')
    expect(errorCode(s, { type: 'RESOLVE_DECISION', optionId: 'date', personId: 'rena' })).toBe('UNKNOWN_OPTION')
    expect(errorCode(s, { type: 'RESOLVE_DECISION', optionId: 'date', personId: 'nobody' })).toBe('UNKNOWN_OPTION')
    const friends = choose(s, 'friends')
    expect(friends.player.partner).toBeNull()
    expect(friends.player.network - s.player.network).toBe(3)
  })

  test('ある型に出せる人がいなければその型は出ず、誰もいなければ出会いは起きない', () => {
    const noLocalMen = meeting((x) => {
      x.player.partnerPreference = 'men'
      x.player.pastPartners = ['sou', 'gen']
    })
    expect(people(noLocalMen).map((id) => PEOPLE[id].type)).toEqual(['venture', 'steady'])
    // Seeking a partner makes the event a meeting whenever one can happen (rules §15.11).
    const seek = (pastPartners: PersonId[]) => {
      let met = 0
      for (let i = 0; i < 20; i++) {
        const s = calm('novaria', (x) => {
          x.player.cash = 500
          x.player.partnerPreference = 'women'
          x.player.pastPartners = pastPartners
          x.personalRng = new Rng(i * 104729 + 3).state
        })
        const n = advance(act(s, lifeAction('seek_partner')))
        if (n.player.decision?.eventId === 'meet') met++
      }
      return met
    }
    expect(seek(['towa', 'ayame'])).toBeGreaterThan(0)
    expect(seek(['towa', 'ayame', 'rena', 'sena', 'kanae', 'mio'])).toBe(0)
  })

  test('見せる年齢は 主人公の年齢 ＋（絵の年齢 − 29）、20歳未満にはしない', () => {
    const at = (age: number) => calm('novaria', (x) => (x.age = age))
    expect(personAge(at(26), 'sou')).toBe(26) // drawn at 29
    expect(personAge(at(26), 'nobu')).toBe(35) // drawn at 38
    expect(personAge(at(53), 'kanae')).toBe(57) // drawn at 33
    expect(personAge(at(20), 'saku')).toBe(20) // drawn at 27: 18 → 20
  })

  test('候補は「金額」の乱数1つで決まる：同じ乱数なら同じ3人', () => {
    const s = calm('novaria')
    for (const roll of rolls) expect(meetCandidates(s, roll)).toEqual(people(withEvent(s, 'meet', roll)))
    expect(new Set(rolls.map((roll) => meetCandidates(s, roll).join())).size).toBeGreaterThan(8)
  })

  test('一緒に暮らすときの相手の年収は型の幅（地元150〜300、挑戦100〜500、安定250〜350）', () => {
    const ranges = { local: [150, 300], venture: [100, 500], steady: [250, 350] } as const
    for (const [type, personId] of [['local', 'towa'], ['venture', 'yuuri'], ['steady', 'nobu']] as const) {
      const s = withEvent(
        calm('novaria', (x) => (x.player.partner = { status: 'dating', since: 14, income: 0, personId, type })),
        'move_in',
        0.5,
      )
      const [min, max] = ranges[type]
      expect(s.player.decision!.amount).toBe(Math.floor((min + 0.5 * (max - min)) / 10) * 10)
      expect(choose(s, 'live').player.partner).toMatchObject({ status: 'living', personId, type, income: s.player.decision!.amount })
    }
  })

  test('型の効き：出来事の重み（地元 店・家 ×1.5、挑戦 出資 ×1.5・大当たり ×1.2、安定 病気 ×0.8）と入院の費用 ×0.8', () => {
    const base = calm('novaria')
    const withPartner = (personId: PersonId) =>
      calm('novaria', (x) => (x.player.partner = { status: 'living', since: 14, income: 200, personId, type: PEOPLE[personId].type }))
    const ratio = (s: GameState, id: LifeEventId) => lifeEventWeight(s, id) / lifeEventWeight(base, id)
    const local = withPartner('ayame')
    expect([ratio(local, 'shop_offer'), ratio(local, 'home_deal'), ratio(local, 'illness')]).toEqual([1.5, 1.5, 1])
    const venture = withPartner('kaito')
    expect([ratio(venture, 'startup_invite'), ratio(venture, 'mega_hit'), ratio(venture, 'side_hit')]).toEqual([1.5, 1.2, 1.2])
    const steady = withPartner('mio')
    expect(ratio(steady, 'illness')).toBeCloseTo(0.8)
    expect(withEvent(steady, 'illness').player.decision!.costMultiplier).toBeCloseTo(0.8)
    expect(withEvent(base, 'illness').player.decision!.costMultiplier).toBeUndefined()
    steady.player.checkupTurnsLeft = 1
    expect(withEvent(steady, 'illness').player.decision!.costMultiplier).toBeCloseTo(0.4)
  })

  test('型の効き：交際中・一緒に暮らす間、毎ターン 地元はつながり・挑戦はやりがい・安定は健康 +2', () => {
    const expected = { local: ['bonds', 'partnerLocal'], venture: ['purpose', 'partnerVenture'], steady: ['health', 'partnerSteady'] } as const
    for (const personId of ['sou', 'rena', 'saku'] as const) {
      const type = PEOPLE[personId].type
      const n = advance(calm('novaria', (x) => (x.player.partner = { status: 'dating', since: 20, income: 0, personId, type })))
      const [pillar, reason] = expected[type]
      expect(n.lastReport!.pillars.steps).toContainEqual({ pillar, amount: 2, reason })
      expect(n.lastReport!.pillars.steps.filter((x) => x.reason.startsWith('partner'))).toHaveLength(1)
    }
    expect(advance(calm('novaria')).lastReport!.pillars.steps.some((x) => x.reason.startsWith('partner'))).toBe(false)
  })

  test('誰を選んでも、世界の系列と個人用乱数の回数は変わらない', () => {
    const start = createGame('people-world', 'people-world', { partnerPreference: 'women' })
    const pickLast = (s: GameState) => {
      const d = s.player.decision
      if (d?.eventId !== 'meet') return s
      const ids = d.options.filter((o) => o.personId)
      return ids.length ? act(s, { type: 'RESOLVE_DECISION', optionId: 'date', personId: ids.at(-1)!.personId }) : s
    }
    const seekAndPick = (s: GameState) => {
      const n = pickLast(s)
      const r = applyAction(n, lifeAction('seek_partner'))
      return r.ok ? r.state : n
    }
    expect(worldTrace(start, seekAndPick)).toEqual(worldTrace(start))
    // The personal stream is drawn 8 times every turn, whoever is chosen.
    const s = withEvent(calm('novaria'), 'meet')
    const [a, b] = people(s)
    expect(advance(date(s, a)).personalRng).toBe(advance(date(s, b)).personalRng)
    expect(advance(date(s, a)).personalRng).toBe(advance(choose(s, 'friends')).personalRng)
  })
})

describe('人通りと隣のマス（rules §16.5.3）', () => {
  const traffic = (s: GameState, tileId: number) => tileTraffic(s, tileId).total

  test('人通り ＝ 区画 ＋ 隣（駅前 +10・工場 +5・空き地 −5）。内訳を区画ごとに返す', () => {
    const s = calm('novaria')
    // Tile 3 (station, top row): below a station, left the shops, right a factory
    expect(tileTraffic(s, 3)).toEqual({
      district: 'station',
      base: 80,
      event: 0,
      neighbors: [
        { district: 'station', amount: 10 },
        { district: 'factory', amount: 5 },
      ],
      pandemic: false,
      total: 95,
    })
    expect(traffic(s, 1)).toBe(30) // homes between outskirts, shops and homes
    expect(traffic(s, 5)).toBe(20) // vacant 10 + two factories
    expect(traffic(s, 29)).toBe(0) // vacant 10 − two vacant tiles
  })

  test('駅前が何マス隣にあっても +20 まで。人通りは 0〜100 に切る', () => {
    const s = calm('novaria', (x) => {
      x.world.town.layout[2] = 'station'
      x.world.town.layout[14] = 'station'
    })
    // Tile 8 (shops): stations above, below and to the right
    expect(tileTraffic(s, 8).neighbors).toEqual([{ district: 'station', amount: 20 }])
    expect(traffic(s, 8)).toBe(80)
    expect(traffic(s, 9)).toBe(100) // station 80 + two stations + a factory = 105
  })

  test('感染症の流れの間は、駅前と商店街の人通りだけ ×0.7（切り捨て）', () => {
    const s = calm('novaria', (x) => (x.world.trends = [{ trendId: 'pandemic_wave', turnsLeft: 2, startAge: 20 }]))
    expect(tileTraffic(s, 2)).toMatchObject({ pandemic: true, total: Math.floor(70 * 0.7) })
    expect(tileTraffic(s, 1)).toMatchObject({ pandemic: false, total: 30 })
  })

  test('マスの値段は 区画の値段 × (人通り + 60) / (区画の人通り + 60)', () => {
    const s = calm('verdia', (x) => (x.world.prices.construction = 137))
    const station = Math.floor((2500 * 137 * 12) / 1000)
    expect(tilePrice(s, 3)).toBe(Math.floor((station * (95 + 60)) / (80 + 60)))
    const vacant = Math.floor((400 * 137 * 12) / 1000)
    expect(tilePrice(s, 29)).toBe(Math.floor((vacant * (0 + 60)) / (10 + 60)))
  })

  test('町の出来事の補正：区画の人通り・隣の人通り・基準の値段の倍率・区画の入れ替えが値段に効く', () => {
    const s = calm('novaria')
    const moved = calm('novaria', (x) => {
      x.world.town.traffic.shops = -15
      x.world.town.nearTraffic.factory = 10
      x.world.town.priceMultiplier.factory = 1.3
      x.world.town.layout[29] = 'station'
    })
    expect(tileTraffic(moved, 2)).toMatchObject({ event: -15, total: 55 })
    // Tile 3 is next to a factory: +10 once
    expect(tileTraffic(moved, 3)).toMatchObject({ event: 10, total: 100 })
    expect(tileTraffic(moved, 9)).toMatchObject({ event: 10 })
    expect(districtPrice(moved, 'factory')).toBe(Math.floor(districtPrice(s, 'factory') * 1.3))
    expect(tileDistrict(29, moved)).toBe('station')
    expect(tileDistrict(29)).toBe('vacant')
    expect(tilePrice(moved, 29)).toBeGreaterThan(5 * tilePrice(s, 29))
    expect(tilePrice(moved, 2)).toBeLessThan(tilePrice(s, 2))
  })
})

describe('隣のマスの柱への効き（rules §16.5.3）', () => {
  const home = (tileId: number, patch: (s: GameState) => void = () => {}) =>
    calm('novaria', (x) => {
      x.player.tiles = [{ tileId, boughtAge: 20, price: 1000, damage: 0, use: 'live' }]
      patch(x)
    })
  const reasons = (s: GameState) => advance(s).lastReport!.pillars.steps.map((x) => x.reason)

  test('住むマスの隣に工場があれば健康 −1（住むマスが工場なら −2 だけ）', () => {
    // Tile 9 (station) is next to the factory at 10; tile 16 is a factory tile
    const n = advance(home(9))
    expect(n.lastReport!.pillars.steps).toContainEqual({ pillar: 'health', amount: -1, reason: 'nearFactory' })
    expect(reasons(home(16))).toContain('livesFactory')
    expect(reasons(home(16))).not.toContain('nearFactory')
    expect(reasons(home(1))).not.toContain('nearFactory')
  })

  test('住むマスの隣に自分の店があれば、つながり +1', () => {
    const s = openShop(home(SHOP_TILE + 1, (x) => (x.player.cash = 5000)), 'diner') // 27 (homes) next to 26
    expect(advance(s).lastReport!.pillars.steps).toContainEqual({ pillar: 'bonds', amount: 1, reason: 'nearOwnShop' })
    const far = openShop(home(1, (x) => (x.player.cash = 5000)), 'diner')
    expect(reasons(far)).not.toContain('nearOwnShop')
  })
})

describe('町の活気（rules §20.2.1）', () => {
  const plan = { work: 5, study: 0, network: 0, side: 0, shop: 5, studyFocus: 'tech' }

  test('活気は 30 から始まり、倍率 (85 + 活気/2)/100 がマスの値段に、その半分の効き 1 + (倍率 − 1)/2 が店の客足に掛かる', () => {
    expect(createGame('vigor-1').world.town.vigor).toBe(30)
    const s = calm('novaria')
    expect(vigorMultiplier(s)).toBe(1)
    const lively = calm('novaria', (x) => (x.world.town.vigor = 100))
    // Tile 26 is a plain shopping-street tile: traffic 60, like its district
    expect(tilePrice(lively, SHOP_TILE)).toBe(Math.floor(districtPrice(lively, 'shops') * 1.35 + 1e-9))
    expect(tilePrice(calm('novaria', (x) => (x.world.town.vigor = 0)), SHOP_TILE)).toBe(Math.floor(districtPrice(s, 'shops') * 0.85 + 1e-9))
    const shop = act(openShop(calm('novaria', (x) => ((x.player.cash = 9000), (x.world.town.vigor = 70))), 'diner'), { type: 'SET_PLAN', plan })
    expect(advance(shop).lastReport!.shops[0].flowFactors).toContainEqual({ source: 'vigor', id: 'vigor', multiplier: 1.1 })
    // At 30 the factor is 1 and is not listed
    const plain = act(openShop(calm('novaria', (x) => (x.player.cash = 9000)), 'diner'), { type: 'SET_PLAN', plan })
    expect(plain.world.town.vigor).toBe(30)
    expect(shopProjection(plain)!.shops[0].flowFactors.some((f) => f.source === 'vigor')).toBe(false)
  })

  test('傷み 50 未満の建物 2 つにつき +1・50 以上は −1 ずつ、ライバルのマス 6 つにつき +1、店 +2、地元の相手と暮らして +2。空き地は数えない', () => {
    const s = openShop(
      calm('novaria', (x) => {
        x.player.cash = 9000
        x.player.partner = { status: 'living', since: 20, income: 200, personId: 'sou', type: 'local' }
        x.player.tiles = [
          { tileId: 1, boughtAge: 20, price: 500, damage: 0, use: 'live' },
          { tileId: 5, boughtAge: 20, price: 400, damage: 0, use: 'none' }, // vacant: no building
          { tileId: 7, boughtAge: 20, price: 500, damage: 45, use: 'none' }, // 53 after this turn's wear
        ]
        x.world.town.rivalTiles = [2, 3, 8, 9, 14, 15, 20] // 7 tiles: +1
      }),
      'diner',
    )
    const n = advance(act(s, { type: 'SET_PLAN', plan }))
    expect(n.lastReport!.town.vigor).toEqual({
      before: 30,
      after: 30 + 1 - 1 + 1 + 2 + 2,
      steps: [
        // The home and the shop's tile: 2 kept buildings, +1
        { reason: 'keptBuildings', amount: 1 },
        { reason: 'neglected', amount: -1 },
        { reason: 'rival', amount: 1 },
        { reason: 'ownShops', amount: 2 },
        { reason: 'partnerLocal', amount: 2 },
      ],
    })
    expect(n.world.town.vigor).toBe(35)
    // Nothing owned, the rival's first 2 tiles: the town stays as it is
    expect(advance(calm('novaria')).lastReport!.town.vigor).toEqual({ before: 30, after: 30, steps: [] })
    // A partner of another type brings nothing to the town
    const venture = structuredClone(s)
    venture.player.partner!.type = 'venture'
    expect(advance(act(venture, { type: 'SET_PLAN', plan })).world.town.vigor).toBe(33)
  })

  test('感染症の流れの間は −2。活気は 0〜100 に収まる', () => {
    const sick = advance(calm('novaria', (x) => (x.world.trends = [{ trendId: 'pandemic_wave', turnsLeft: 3, startAge: 20 }])))
    expect(sick.lastReport!.town.vigor.steps).toContainEqual({ reason: 'epidemic', amount: -2 })
    expect(sick.world.town.vigor).toBe(28)
    expect(advance(calm('novaria', (x) => ((x.world.town.vigor = 1), (x.world.trends = [{ trendId: 'pandemic_wave', turnsLeft: 3, startAge: 20 }])))).world.town.vigor).toBe(0)
    const full = openShop(calm('novaria', (x) => ((x.player.cash = 9000), (x.world.town.vigor = 100))), 'diner')
    full.player.tiles.push(...[1, 7, 13, 19].map((tileId) => ({ tileId, boughtAge: 20, price: 500, damage: 0, use: 'none' as const })))
    expect(advance(full).world.town.vigor).toBe(100)
  })

  test('町の出来事の結果で活気が上がる：新駅 +10・大型店 +5・灯石 +10。撤回や白紙では動かない', () => {
    const resolving = (eventId: 'new_station' | 'big_store' | 'lumistone', outcomeIndex: number) =>
      advance(calm('novaria', (x) => (x.world.activeEvents = [{ eventId, omenAge: x.age - 3, leadRemaining: 1, outcomeIndex, clueRoll: 0.5 }])))
    for (const [id, amount, reason] of [['new_station', 10, 'newStation'], ['big_store', 5, 'bigStore'], ['lumistone', 10, 'lumistone']] as const) {
      const n = resolving(id, 0)
      expect(n.lastReport!.town.vigor.steps).toContainEqual({ reason, amount })
      expect(n.world.town.vigor).toBe(30 + amount)
    }
    expect(resolving('big_store', 1).world.town.vigor).toBe(30)
    expect(resolving('new_station', 1).world.town.vigor).toBe(30)
  })

  test('まとめて直す：傷みのある自分のマスを全部直し、費用は合計。足りなければ蓄えから。傷みがなければ断られる', () => {
    const s = calm('novaria', (x) => {
      x.player.cash = 5000
      x.player.tiles = [
        { tileId: 1, boughtAge: 20, price: 500, damage: 40, use: 'live' },
        { tileId: 7, boughtAge: 20, price: 500, damage: 0, use: 'none' },
        { tileId: SHOP_TILE, boughtAge: 20, price: 1500, damage: 64, use: 'none' },
      ]
    })
    const cost = repairCost(s, s.player.tiles[0]) + repairCost(s, s.player.tiles[2])
    const n = act(s, { type: 'TOWN_ACTION', tileId: 1, op: 'repair_all' })
    expect(n.player.tiles.map((t) => t.damage)).toEqual([0, 0, 0])
    expect(n.player.cash).toBe(5000 - cost)
    expect(errorCode(n, { type: 'TOWN_ACTION', tileId: 1, op: 'repair_all' })).toBe('ACTION_UNAVAILABLE')
    const saver = structuredClone(s)
    saver.player.cash = 0
    saver.player.holdings = { tech: 100, energy: 0, construction: 0, consumer: 0 }
    saver.player.costBasis = { tech: 100 * saver.world.prices.tech, energy: 0, construction: 0, consumer: 0 }
    const paid = act(saver, { type: 'TOWN_ACTION', tileId: 1, op: 'repair_all' })
    expect(paid.player.holdings.tech).toBeLessThan(100)
    expect(paid.player.cash).toBeGreaterThanOrEqual(0)
  })
})

describe('持ち主・売り出し・ライバル（rules §20.2.3）', () => {
  /** A calm state whose next world draws come from `i`. */
  const roll = (i: number, patch: (s: GameState) => void = () => {}) =>
    calm('novaria', (x) => {
      x.player.cash = 50000
      x.worldRng = new Rng(i * 2654435761 + 7).state
      patch(x)
    })
  const mine = (...ids: number[]) => ids.map((tileId) => ({ tileId, boughtAge: 20, price: 500, damage: 0, use: 'none' as const }))

  test('ライバルは駅前・商店街の最初のマスを持って始まり、町の人のマス 3 つが売り出されている', () => {
    const s = createGame('market-1')
    expect(s.world.town.rivalTiles).toEqual([2, 3])
    expect(tileOwner(s, 3)).toBe('rival')
    expect(tileOwner(s, 1)).toBe('town')
    expect(s.world.town.listed).toHaveLength(3)
    expect(new Set(s.world.town.listed).size).toBe(3)
    for (const id of s.world.town.listed) expect(tileOwner(s, id)).toBe('town')
    expect(s.world.town.offer).toBeNull()
  })

  test('買う値段：売り出し中は値段、町の人に頼むと ×1.5、ライバルからは ×2.0。ライバルから買えば店ごとなくなる', () => {
    const s = calm('novaria', (x) => {
      x.player.cash = 50000
      x.world.town.listed = [1]
      x.world.town.rivalShops = [3]
    })
    expect(buyPrice(s, 1)).toBe(tilePrice(s, 1))
    expect(buyPrice(s, 7)).toBe(Math.floor(tilePrice(s, 7) * 1.5 + 1e-9))
    expect(buyPrice(s, 3)).toBe(tilePrice(s, 3) * 2)
    const a = act(s, { type: 'TOWN_ACTION', tileId: 7, op: 'buy' })
    expect(a.player.cash).toBe(50000 - buyPrice(s, 7)!)
    expect(buyPrice(a, 7)).toBeNull()
    const b = act(a, { type: 'TOWN_ACTION', tileId: 3, op: 'buy' })
    expect(b.player.cash).toBe(a.player.cash - buyPrice(a, 3)!)
    expect(b.world.town.rivalTiles).toEqual([2])
    expect(b.world.town.rivalShops).toEqual([])
    const c = act(b, { type: 'TOWN_ACTION', tileId: 1, op: 'buy' })
    expect(c.world.town.listed).toEqual([])
  })

  test('毎回の時間進行で売り出しは町の人のマス 3 つに入れ替わり、前の売り出しの残りを 50% でライバルが 1 つ買う', () => {
    let bought = 0
    const n = 400
    for (let i = 0; i < n; i++) {
      const s = roll(i, (x) => (x.world.town.listed = [1, 7, 13]))
      const a = advance(s)
      const m = a.lastReport!.town.market
      expect(m.listed).toEqual(a.world.town.listed)
      expect(a.world.town.listed).toHaveLength(3)
      for (const id of a.world.town.listed) expect(tileOwner(a, id)).toBe('town')
      if (m.rivalBought.length > 0) {
        bought++
        expect([1, 7, 13]).toContain(m.rivalBought[0].tileId)
        expect(a.world.town.rivalTiles).toContain(m.rivalBought[0].tileId)
        expect(a.lifeLog.at(-1)!.kind === 'world' || a.lifeLog.some((e) => e.text === rivalBoughtLine(TOWN_LAYOUT[m.rivalBought[0].tileId], false))).toBe(true)
      }
    }
    expect(Math.abs(bought / n - 0.5)).toBeLessThan(0.07)
    // Tiles the player bought are not taken; with nothing left, the rival buys nothing
    const none = advance(roll(1, (x) => ((x.world.town.listed = []), (x.player.tiles = mine(1)))))
    expect(none.lastReport!.town.market.rivalBought).toEqual([])
  })

  test('新駅の予定地が町の人のマスなら、前兆の次の更新でライバルが先に買う：人生で最初の前兆は 30%、2 回目からは 60%', () => {
    const rate = (earlier: boolean) => {
      let taken = 0
      const n = 400
      for (let i = 0; i < n; i++) {
        const s = roll(i, (x) => {
          x.world.activeEvents = [{ eventId: 'new_station', omenAge: x.age, leadRemaining: 2, outcomeIndex: 1, clueRoll: 0.5 }]
          x.world.omenHistory = [...(earlier ? [{ eventId: 'new_station' as const, age: 20 }] : []), { eventId: 'new_station', age: x.age }]
          x.world.town.stationSite = 29
          x.world.town.listed = [1, 7, 13]
        })
        const m = advance(s).lastReport!.town.market
        if (m.rivalBought.some((b) => b.tileId === 29 && b.stationSite)) taken++
        // When the site is checked, no other tile is bought first that turn
        expect(m.rivalBought.length).toBeLessThanOrEqual(1)
      }
      return taken / n
    }
    expect(Math.abs(rate(false) - 0.3)).toBeLessThan(0.07)
    expect(Math.abs(rate(true) - 0.6)).toBeLessThan(0.07)
    // A site the player already owns is safe
    const safe = advance(roll(3, (x) => {
      x.world.activeEvents = [{ eventId: 'new_station', omenAge: x.age, leadRemaining: 2, outcomeIndex: 1, clueRoll: 0.5 }]
      x.world.town.stationSite = 29
      x.player.tiles = mine(29)
    }))
    expect(safe.player.tiles.map((t) => t.tileId)).toContain(29)
  })

  test('買収の話は 20%：住むマス以外で値段が一番高いマスを ×1.4 で。受ければ手数料なしで売れ、店は閉まる', () => {
    let offers = 0
    const n = 400
    for (let i = 0; i < n; i++) {
      const s = roll(i, (x) => (x.player.tiles = [...mine(1, 26), { tileId: 9, boughtAge: 20, price: 500, damage: 0, use: 'live' as const }]))
      const a = advance(s)
      const o = a.world.town.offer
      if (!o) continue
      offers++
      // 9 is a station tile but the home; 26 (shops) is dearer than 1 (homes). Priced at the market step, before
      // step 10 moves the vigor.
      const atMarket = structuredClone(a)
      atMarket.world.town.vigor = a.lastReport!.town.vigor.before
      expect(o).toEqual({ tileId: 26, price: Math.floor(tilePrice(atMarket, 26) * 1.4 + 1e-9) })
      expect(a.lastReport!.town.market.offer).toEqual(o)
    }
    expect(Math.abs(offers / n - 0.2)).toBeLessThan(0.06)
    const shop = openShop(calm('novaria', (x) => (x.player.cash = 9000)), 'diner')
    shop.world.town.offer = { tileId: SHOP_TILE, price: 3000 }
    expect(errorCode(shop, { type: 'TOWN_ACTION', tileId: 1, op: 'accept_offer' })).toBe('ACTION_UNAVAILABLE')
    const sold = act(shop, { type: 'TOWN_ACTION', tileId: SHOP_TILE, op: 'accept_offer' })
    expect(sold.player.cash).toBe(shop.player.cash + 3000 + 300) // + the diner's refund
    expect(sold.player.shops).toEqual([])
    expect(sold.player.tiles).toEqual([])
    expect(sold.world.town.rivalTiles).toContain(SHOP_TILE)
    expect(sold.world.town.offer).toBeNull()
    expect(sold.lifeLog.at(-1)!.text).toBe(rivalOfferAcceptedLine('shops', 3000))
  })

  test('買収の話をそのままにすると、ライバルは隣の町の人のマスで人通りが一番多いものに店を開き、隣の自分の店は客足 ×0.9', () => {
    const plan = { work: 5, study: 0, network: 0, side: 0, shop: 5, studyFocus: 'tech' }
    const s = act(openShop(calm('novaria', (x) => (x.player.cash = 9000)), 'diner'), { type: 'SET_PLAN', plan })
    s.world.town.offer = { tileId: SHOP_TILE, price: 3000 }
    const a = advance(s)
    // Neighbours of 26: 20 (shops, next to the station: busiest), 32 (shops), 25 and 27 (homes)
    expect(a.lastReport!.town.market.rivalShop).toEqual({ tileId: 20, nearTileId: SHOP_TILE })
    expect(a.world.town.rivalShops).toEqual([20])
    expect(a.world.town.rivalTiles).toContain(20)
    expect(a.lifeLog.some((e) => e.text === rivalShopOpenedLine('shops') && e.kind === 'world')).toBe(true)
    const b = advance(act(a, { type: 'SET_PLAN', plan }))
    expect(b.lastReport!.shops[0].flowFactors).toContainEqual({ source: 'rival', id: 'rival', multiplier: 0.9 })
    // Buying the rival's tile removes its shop and the factor
    const back = act(b, { type: 'TOWN_ACTION', tileId: 20, op: 'buy' })
    expect(back.world.town.rivalShops).toEqual([])
    expect(shopProjection(back)!.shops[0].flowFactors.some((f) => f.source === 'rival')).toBe(false)
  })

  test('ライバルのマスは 12 まで。世界用乱数は毎回同じ回数だけ引き、持ちマスや買収の話で世界の系列は変わらない', () => {
    const full = advance(roll(5, (x) => {
      x.world.town.rivalTiles = [2, 3, 8, 9, 14, 15, 20, 21, 4, 10, 16, 22]
      x.world.town.listed = [1, 7, 13]
      x.player.tiles = mine(26)
      x.world.town.offer = { tileId: 26, price: 1000 }
    }))
    expect(full.world.town.rivalTiles).toHaveLength(12)
    expect(full.world.town.rivalShops).toEqual([])
    for (let i = 0; i < 30; i++) {
      const plain = advance(roll(i))
      const busy = advance(roll(i, (x) => {
        x.player.tiles = mine(1, 7, 26, 13)
        x.world.town.offer = { tileId: 26, price: 1000 }
        x.world.town.listed = [19, 25, 31]
      }))
      expect(busy.worldRng).toBe(plain.worldRng)
      expect(worldSeries(busy)).toEqual(worldSeries(plain))
    }
  })
})

describe('町の顔役（rules §20.2.4）', () => {
  const many = (n: number) =>
    [1, 7, 13, 19, 25, 31, 0, 6, 12, 18, 24, 30].slice(0, n).map((tileId) => ({ tileId, boughtAge: 20, price: 500, damage: 0, use: 'none' as const }))

  test('マス 8 以上かつ活気 70 以上で町の顔役：人生の線に記録し、毎ターン つながり +2・やりがい +1', () => {
    const s = calm('novaria', (x) => {
      x.player.tiles = many(8)
      x.world.town.vigor = 80
    })
    const a = advance(s)
    expect(a.milestones.some((m) => m.id === 'town_figure')).toBe(true)
    expect(a.lifeLog.some((e) => e.text === TOWN_FACE_LINE)).toBe(true)
    expect(a.lastReport!.pillars.steps).toContainEqual({ pillar: 'bonds', amount: 2, reason: 'townFigure' })
    expect(a.lastReport!.pillars.steps).toContainEqual({ pillar: 'purpose', amount: 1, reason: 'townFigure' })
    // Recorded once
    expect(advance(a).lifeLog.filter((e) => e.text === TOWN_FACE_LINE)).toHaveLength(1)
    const few = advance(calm('novaria', (x) => ((x.player.tiles = many(7)), (x.world.town.vigor = 80))))
    expect(few.milestones.some((m) => m.id === 'town_figure')).toBe(false)
    expect(few.lastReport!.pillars.steps.some((x) => x.reason === 'townFigure')).toBe(false)
    const quiet = advance(calm('novaria', (x) => ((x.player.tiles = many(8)), (x.world.town.vigor = 40))))
    expect(quiet.milestones.some((m) => m.id === 'town_figure')).toBe(false)
  })

  test('36 マス全部を持つと「町のすべてのマスを持った」', () => {
    const s = calm('novaria', (x) => {
      x.player.cash = 1_000_000
      x.world.town.rivalTiles = []
      x.player.tiles = TOWN_LAYOUT.map((_, tileId) => ({ tileId, boughtAge: 20, price: 500, damage: 0, use: 'none' as const })).filter((t) => t.tileId !== 35)
    })
    const a = act(s, { type: 'TOWN_ACTION', tileId: 35, op: 'buy' })
    expect(a.milestones.some((m) => m.id === 'whole_town')).toBe(true)
    // The dream's gate line (rules §22.2) may follow it in the same action.
    expect(a.lifeLog.some((l) => l.age === a.age && l.text === ALL_TILES_LINE)).toBe(true)
  })
})

describe('町の出来事（rules §16.6）', () => {
  /** A calm state whose next advance resolves the given town event outcome. */
  const resolving = (eventId: 'new_station' | 'big_store' | 'lumistone', outcomeIndex: number, patch: (s: GameState) => void = () => {}) =>
    calm('novaria', (x) => {
      x.world.activeEvents = [{ eventId, omenAge: x.age - 3, leadRemaining: 1, outcomeIndex, clueRoll: 0.5 }]
      // Its omen is in the history, so the same event is not drawn again right away
      x.world.omenHistory = [{ eventId, age: x.age - 3 }]
      patch(x)
    })

  test('新駅の開業：並びで最初の空き地が駅前になり、持っている空き地は持ち主のまま値段が上がる', () => {
    const s = resolving('new_station', 0, (x) => {
      x.player.tiles = [{ tileId: 5, boughtAge: 20, price: 400, damage: 0, use: 'none' }]
    })
    const before = tilePrice(s, 5)
    const n = advance(s)
    expect(n.world.town.layout[5]).toBe('station')
    expect(n.world.town.layout.filter((d) => d === 'vacant')).toHaveLength(3)
    expect(n.player.tiles[0]).toMatchObject({ tileId: 5, use: 'none' })
    const r = n.lastReport!.town.events
    expect(r).toHaveLength(1)
    expect(r[0]).toMatchObject({ eventId: 'new_station', outcomeIndex: 0, changedTiles: [5] })
    expect(r[0].myTiles).toEqual([
      expect.objectContaining({ tileId: 5, districtBefore: 'vacant', districtAfter: 'station', priceBefore: before }),
    ])
    expect(r[0].myTiles[0].priceAfter).toBeGreaterThan(5 * before)
    // A station now has a building: it can be lived in
    expect(errorCode(n, { type: 'TOWN_ACTION', tileId: 5, op: 'live' })).toBeNull()
  })

  test('新駅は予定地（前兆の時に決めた空き地）に開き、結末が出たら予定地は消える', () => {
    const s = resolving('new_station', 0, (x) => (x.world.town.stationSite = 29))
    const n = advance(s)
    expect(n.world.town.layout[29]).toBe('station')
    expect(n.world.town.layout[5]).toBe('vacant')
    expect(n.lastReport!.town.events[0].changedTiles).toEqual([29])
    expect(n.world.town.stationSite).toBeNull()
    expect(advance(resolving('new_station', 1, (x) => (x.world.town.stationSite = 29))).world.town.stationSite).toBeNull()
  })

  test('new_station の前兆が出ると、世界用乱数で空き地から予定地が決まり、結末まで残る。人生ごとに場所が変わる', () => {
    const vacant = TOWN_LAYOUT.flatMap((d, i) => (d === 'vacant' ? [i] : []))
    const sites = new Set<number>()
    let seen = 0
    for (let i = 0; i < 120; i++) {
      let s = createGame(`site-${i}`, `site-${i}`, { land: 'town' })
      while (!s.finished) {
        s = advance(decide(s, 'passive'))
        const pending = s.world.activeEvents.some((a) => a.eventId === 'new_station')
        if (pending) {
          seen++
          expect(vacant).toContain(s.world.town.stationSite)
          // Only first omens (no station built yet), so 'the first vacant tile' cannot pass as random
          if (s.world.town.layout.every((d, t) => d === TOWN_LAYOUT[t])) sites.add(s.world.town.stationSite!)
        } else expect(s.world.town.stationSite).toBeNull()
      }
    }
    expect(seen).toBeGreaterThan(0)
    expect(sites.size).toBeGreaterThan(2)
  })

  test('町の出来事の結末は、自分のマスへの効きを添えて人生の記録に残る', () => {
    const s = resolving('new_station', 0, (x) => {
      x.world.town.stationSite = 5
      x.player.tiles = [{ tileId: 5, boughtAge: 20, price: 400, damage: 0, use: 'none' }]
    })
    const n = advance(s)
    const line = n.lifeLog.find((e) => e.kind === 'world' && e.text.includes(EVENTS.new_station.omen))!
    expect(line.text).toBe(`6年前の「${EVENTS.new_station.omen}」→ ${townEventLine(n.lastReport!.town.events[0])}`)
    expect(line.text).toContain('あなたの空き地のマスは駅前になり')
  })

  test('新駅が白紙なら町は変わらず、報告にも出ない', () => {
    const n = advance(resolving('new_station', 1))
    expect(n.world.town.layout).toEqual([...TOWN_LAYOUT])
    expect(n.lastReport!.town.events).toEqual([])
  })

  test('大型店：開業で駅前 +10・商店街 −15、撤回で商店街 +5。自分のマスの人通りの前後が出る', () => {
    const mine = (x: GameState) => (x.player.tiles = [{ tileId: SHOP_TILE, boughtAge: 20, price: 1500, damage: 0, use: 'none' }])
    const open = advance(resolving('big_store', 0, mine))
    expect(open.world.town.traffic).toEqual({ station: 10, shops: -15 })
    expect(tileTraffic(open, SHOP_TILE).total).toBe(45)
    expect(open.lastReport!.town.events[0].myTiles).toEqual([
      expect.objectContaining({ tileId: SHOP_TILE, trafficBefore: 60, trafficAfter: 45 }),
    ])
    const withdrawn = advance(resolving('big_store', 1, mine))
    expect(withdrawn.world.town.traffic).toEqual({ shops: 5 })
    expect(withdrawn.lastReport!.town.events[0].myTiles[0]).toMatchObject({ trafficBefore: 60, trafficAfter: 65 })
  })

  test('灯石：工場 +20、工場の隣 +10、工場の基準の値段 ×1.3', () => {
    const n = advance(resolving('lumistone', 0))
    expect(n.world.town).toMatchObject({ traffic: { factory: 20 }, nearTraffic: { factory: 10 }, priceMultiplier: { factory: 1.3 } })
    expect(tileTraffic(n, 16).event).toBe(30) // a factory next to factories
    expect(tileTraffic(n, 1).event).toBe(0)
    const quartz = advance(resolving('lumistone', 1))
    expect(worldSeries(quartz).towns.town).toMatchObject({ layout: [...TOWN_LAYOUT], traffic: {}, nearTraffic: {}, priceMultiplier: {} })
  })

  test('感染症の流れの間だけ駅前・商店街の人通りが下がり、流れが終われば戻る', () => {
    const s = calm('novaria', (x) => (x.world.trends = [{ trendId: 'pandemic_wave', turnsLeft: 1, startAge: 20 }]))
    expect(tileTraffic(s, SHOP_TILE).total).toBe(42)
    const after = advance(s)
    if (!after.world.trends.some((t) => t.trendId === 'pandemic_wave')) expect(tileTraffic(after, SHOP_TILE).total).toBe(60)
  })
})

describe('生まれの土地（rules §21）', () => {
  /** A fresh life born in a land, with no event pending and the region multipliers at 1. */
  const bornIn = (land: LandId, patch: (s: GameState) => void = () => {}) =>
    fixture(
      'novaria',
      (x) => {
        x.world.activeEvents = []
        patch(x)
      },
      land,
    )
  const resolvingIn = (land: LandId, eventId: EventId, outcomeIndex: number, patch: (s: GameState) => void = () => {}) =>
    advance(
      bornIn(land, (x) => {
        x.world.activeEvents = [{ eventId, omenAge: x.age - 3, leadRemaining: 1, outcomeIndex, clueRoll: 0.5 }]
        x.world.omenHistory = [{ eventId, age: x.age - 3 }]
        patch(x)
      }),
    )

  test('土地は開始時に町・海・谷から等確率で引き、個人シードだけで決まる。options で指定できる', () => {
    const count: Record<string, number> = { town: 0, sea: 0, valley: 0 }
    for (let i = 0; i < 600; i++) count[createGame(`w-${i}`, `land-${i}`).player.land]++
    // 600 draws of 1/3: 200 each, sd ≈ 11.5
    for (const land of LAND_IDS) expect(Math.abs(count[land] - 200)).toBeLessThan(50)
    for (let i = 0; i < 10; i++) expect(createGame('a', `p-${i}`).player.land).toBe(createGame('b', `p-${i}`).player.land)
    expect(createGame('a', 'p', { land: 'valley' }).player.land).toBe('valley')
    // Drawing the land takes nothing from the personal or world stream: the same life as naming that land
    for (let i = 0; i < 10; i++) {
      const drawn = createGame('a', `p-${i}`)
      expect(createGame('a', `p-${i}`, { land: drawn.player.land })).toEqual(drawn)
    }
  })

  test('土地で世界用・個人用の乱数の系列は変わらず、3つの土地の町を同じに持つ', () => {
    const [town, sea, valley] = (['town', 'sea', 'valley'] as const).map((land) => createGame('world-1', 'me-0', { land }))
    for (const other of [sea, valley]) {
      expect(other.worldRng).toBe(town.worldRng)
      expect(other.personalRng).toBe(town.personalRng)
      expect({ ...other.player, land: 'town', birthLand: 'town' }).toEqual(town.player)
      expect(worldSeries(other)).toEqual(worldSeries(town))
    }
    expect(Object.keys(sea.world.otherTowns).sort()).toEqual(['town', 'valley'])
    expect(sea.world.town.layout).toEqual([...LANDS.sea.layout])
  })

  test('どの土地に生まれても、世界の出来事・株価・3つの町の系列は同じ（rules §21.5）', () => {
    const base = worldTrace(createGame('world-2', 'me-1', { land: 'town' }))
    expect(worldTrace(createGame('world-2', 'me-1', { land: 'sea' }), activeStrategy)).toEqual(base)
    expect(worldTrace(createGame('world-2', 'me-1', { land: 'valley' }))).toEqual(base)
  })

  test('町の土地の値は §16 のまま。区画の役割と建物の有無はどの土地でも同じで、36マス', () => {
    for (const d of Object.keys(DISTRICTS) as (keyof typeof DISTRICTS)[]) {
      expect(LANDS.town.districts[d]).toEqual({ basePrice: DISTRICTS[d].basePrice, footfall: DISTRICTS[d].footfall })
    }
    expect([...LANDS.town.layout]).toEqual([...TOWN_LAYOUT])
    for (const land of LAND_IDS) {
      expect(LANDS[land].layout).toHaveLength(36)
      expect(Object.keys(LANDS[land].districts).sort()).toEqual(Object.keys(DISTRICTS).sort())
    }
  })

  test('海と谷の区画の値段・人通りは §21.2 の表のとおり', () => {
    const sea = bornIn('sea', (x) => (x.world.prices.construction = 137))
    // novaria's living-cost multiplier, from the town's own price: the same factor applies in every land
    const factor = districtPrice(bornIn('town', (x) => (x.world.prices.construction = 137)), 'station') / 2500
    expect(districtPrice(sea, 'station')).toBe(Math.floor(2200 * factor + 1e-9))
    expect(districtPrice(sea, 'vacant')).toBe(Math.floor(300 * factor + 1e-9))
    const valley = bornIn('valley', (x) => (x.world.prices.construction = 137))
    expect(districtPrice(valley, 'factory')).toBe(Math.floor(1000 * factor + 1e-9))
    expect(districtPrice(valley, 'homes')).toBe(Math.floor(900 * factor + 1e-9))
    // A tile's own traffic is its land's: the sea's port 80, the valley's rocks 5
    expect(tileTraffic(sea, LANDS.sea.layout.indexOf('station')).base).toBe(80)
    expect(tileTraffic(valley, LANDS.valley.layout.indexOf('vacant')).base).toBe(5)
  })

  test('並び：海は左端の列が砂浜と港、谷は中央2列に湯の町。ライバルはその土地の最初の湯の町（港）と通りから始める', () => {
    for (let row = 0; row < 6; row++) expect(['vacant', 'station']).toContain(LANDS.sea.layout[row * 6])
    const valleyStations = LANDS.valley.layout.flatMap((d, i) => (d === 'station' ? [i % 6] : []))
    expect(new Set(valleyStations)).toEqual(new Set([2, 3]))
    for (const land of LAND_IDS) {
      const s = createGame('r', 'r', { land })
      const layout = LANDS[land].layout
      expect(s.world.town.rivalTiles).toEqual([layout.indexOf('station'), layout.indexOf('shops')].sort((a, b) => a - b))
    }
  })

  test('町の出来事はその出来事の土地の町を変え、住んでいない土地の町にも効く。報告は住んでいる町の分だけ', () => {
    // A new station is the town's: born by the sea, the town (not the sea) gets the station
    const station = resolvingIn('sea', 'new_station', 0)
    expect(station.world.town.layout).toEqual([...LANDS.sea.layout])
    expect(station.world.otherTowns.town!.layout.filter((d) => d === 'station')).toHaveLength(5)
    expect(station.lastReport!.town.events).toEqual([])
    expect(station.lastReport!.town.vigor.steps).toEqual([])
    // A big store opens in all three
    const store = resolvingIn('valley', 'big_store', 0)
    for (const t of [store.world.town, store.world.otherTowns.town!, store.world.otherTowns.sea!]) {
      expect(t.traffic).toEqual({ station: 10, shops: -15 })
    }
    expect(store.lastReport!.town.vigor.steps).toContainEqual({ reason: 'bigStore', amount: 5 })
  })

  test('灯石は町と谷の出来事。谷では坑道の基準の値段 ×1.5・活気 +15、町は ×1.3・+10、海は変わらない', () => {
    const valley = resolvingIn('valley', 'lumistone', 0)
    expect(valley.world.town.priceMultiplier).toEqual({ factory: 1.5 })
    expect(valley.lastReport!.town.vigor.steps).toContainEqual({ reason: 'lumistone', amount: 15 })
    expect(valley.world.otherTowns.town!.priceMultiplier).toEqual({ factory: 1.3 })
    expect(valley.world.otherTowns.sea!.priceMultiplier).toEqual({})
    const sea = resolvingIn('sea', 'lumistone', 0)
    expect(sea.world.town.priceMultiplier).toEqual({})
    expect(sea.world.town.traffic).toEqual({})
    expect(sea.lastReport!.town.events).toEqual([])
    expect(sea.world.otherTowns.valley!.priceMultiplier).toEqual({ factory: 1.5 })
  })

  test('新しい航路・新しい湯・嵐は §21.3.1 の表のとおり（リード・確率・株の補正）', () => {
    expect(EVENTS.new_route).toMatchObject({ lead: 2 })
    expect(EVENTS.new_route.outcomes.map((o) => [o.probability, o.modifiers])).toEqual([
      [0.65, { consumer: 0.1 }],
      [0.35, { consumer: -0.05 }],
    ])
    expect(EVENTS.new_spring).toMatchObject({ lead: 2 })
    expect(EVENTS.new_spring.outcomes.map((o) => [o.probability, o.modifiers])).toEqual([
      [0.65, { construction: 0.1 }],
      [0.35, { construction: -0.05 }],
    ])
    expect(EVENTS.storm).toMatchObject({ lead: 1 })
    expect(EVENTS.storm.outcomes.map((o) => [o.probability, o.modifiers])).toEqual([
      [0.5, {}],
      [0.5, {}],
    ])
  })

  test('新しい航路は海の砂浜の予定地を港にし活気 +10、新しい湯は谷の岩場を湯の町にし活気 +10', () => {
    const sandSite = LANDS.sea.layout.lastIndexOf('vacant')
    const route = resolvingIn('sea', 'new_route', 0, (x) => (x.world.town.stationSite = sandSite))
    expect(route.world.town.layout[sandSite]).toBe('station')
    expect(route.world.town.stationSite).toBeNull()
    expect(route.lastReport!.town.events[0].changedTiles).toEqual([sandSite])
    expect(route.lastReport!.town.vigor.steps).toContainEqual({ reason: 'newRoute', amount: 10 })
    const rockSite = LANDS.valley.layout.lastIndexOf('vacant')
    // Born in the town, the valley's spring still opens there (rules §21.3.1)
    const spring = resolvingIn('town', 'new_spring', 0, (x) => (x.world.otherTowns.valley!.stationSite = rockSite))
    expect(spring.world.otherTowns.valley!.layout[rockSite]).toBe('station')
    expect(spring.world.otherTowns.valley!.stationSite).toBeNull()
    expect(spring.world.town.layout).toEqual([...TOWN_LAYOUT])
    expect(spring.lastReport!.town.events).toEqual([])
    const none = resolvingIn('sea', 'new_route', 1, (x) => (x.world.town.stationSite = sandSite))
    expect(none.world.town.layout).toEqual([...LANDS.sea.layout])
    expect(none.world.town.stationSite).toBeNull()
  })

  test('航路・湯の前兆で、その土地の空き地から予定地を引く。どの土地に生まれても同じ場所', () => {
    for (const [eventId, land] of [['new_route', 'sea'], ['new_spring', 'valley']] as const) {
      const vacant = LANDS[land].layout.flatMap((d, i) => (d === 'vacant' ? [i] : []))
      const sites = new Set<number>()
      let seen = 0
      for (let i = 0; i < 150 && sites.size < 3; i++) {
        let here = createGame(`ls-${i}`, `ls-${i}`, { land })
        let away = createGame(`ls-${i}`, `ls-${i}`, { land: 'town' })
        while (!here.finished) {
          here = advance(decide(here, 'passive'))
          away = advance(decide(away, 'passive'))
          if (!here.world.activeEvents.some((a) => a.eventId === eventId)) continue
          seen++
          const site = here.world.town.stationSite
          expect(away.world.otherTowns[land]!.stationSite).toBe(site)
          if (here.world.town.layout.every((d, t) => d === LANDS[land].layout[t])) {
            expect(vacant).toContain(site)
            sites.add(site!)
          }
        }
      }
      expect(seen).toBeGreaterThan(0)
      expect(sites.size).toBeGreaterThan(1)
    }
  })

  test('嵐が来ると、海岸の列にある自分の建物のマスだけ傷み +20（上限100）。それたら何もしない', () => {
    const port = LANDS.sea.coast.find((id) => LANDS.sea.layout[id] === 'station')!
    const sand = LANDS.sea.coast.find((id) => LANDS.sea.layout[id] === 'vacant')!
    const inland = 1
    const mine = (x: GameState) => {
      x.player.tiles = [
        { tileId: port, boughtAge: 20, price: 2000, damage: 90, use: 'none' },
        { tileId: sand, boughtAge: 20, price: 300, damage: 0, use: 'none' },
        { tileId: inland, boughtAge: 20, price: 1000, damage: 10, use: 'none' },
      ]
    }
    const hit = resolvingIn('sea', 'storm', 0, mine)
    expect(hit.lastReport!.town.events[0].damaged).toEqual([{ tileId: port, damageBefore: 90, damageAfter: 100 }])
    // Wear (+8) comes after; the port was already at the cap
    expect(hit.player.tiles.map((t) => t.damage)).toEqual([100, 0, 18])
    const passed = resolvingIn('sea', 'storm', 1, mine)
    expect(passed.player.tiles.map((t) => t.damage)).toEqual([98, 0, 18])
    // Born elsewhere, the sea's storm touches nothing of the player's
    const away = resolvingIn('town', 'storm', 0, (x) => (x.player.tiles = [{ tileId: 6, boughtAge: 20, price: 2000, damage: 0, use: 'none' }]))
    expect(away.player.tiles[0].damage).toBe(8)
    expect(away.lastReport!.town.events).toEqual([])
  })

  test('海でライバルが予定地を先に買うと、人生の記録は航路の予定地として出る', () => {
    const sandSite = LANDS.sea.layout.lastIndexOf('vacant')
    let found = false
    for (let i = 0; i < 40 && !found; i++) {
      const s = bornIn('sea', (x) => {
        x.world.activeEvents = [{ eventId: 'new_route', omenAge: x.age, leadRemaining: 2, outcomeIndex: 1, clueRoll: 0.5 }]
        x.world.omenHistory = [
          { eventId: 'new_route', age: x.age - 9 },
          { eventId: 'new_route', age: x.age },
        ]
        x.world.town.stationSite = sandSite
        x.personalSeed = `rs-${i}`
        x.seed = `rs-${i}`
        x.worldRng = i * 7
      })
      const n = advance(s)
      const bought = n.lastReport!.town.market.rivalBought.find((b) => b.stationSite)
      if (!bought) continue
      found = true
      expect(n.lifeLog.some((e) => e.text === rivalBoughtLine('vacant', true, 'new_route'))).toBe(true)
    }
    expect(found).toBe(true)
  })

  test('土地の柱の傾向：海はつながり +1、谷はやりがい +1、40歳からは健康 −1。理由は land。町にはない（rules §21.3）', () => {
    const landSteps = (land: LandId, age = 20) =>
      advance(bornIn(land, (x) => (x.age = age))).lastReport!.pillars.steps.filter((x) => x.reason === 'land')
    expect(landSteps('sea')).toEqual([{ pillar: 'bonds', amount: 1, reason: 'land' }])
    expect(landSteps('valley')).toEqual([{ pillar: 'purpose', amount: 1, reason: 'land' }])
    expect(landSteps('valley', 37)).toEqual([{ pillar: 'purpose', amount: 1, reason: 'land' }])
    expect(landSteps('valley', 40)).toEqual([
      { pillar: 'purpose', amount: 1, reason: 'land' },
      { pillar: 'health', amount: -1, reason: 'land' },
    ])
    expect(landSteps('town', 50)).toEqual([])
  })

  test('土地の出来事の重みは、大漁・落石が 0.5、不漁・鉱脈が 2（rules §21.3）', () => {
    const sea = bornIn('sea', (x) => ((x.player.cash = 3000), (x.player.jobId = 'clerk')))
    const valley = bornIn('valley', (x) => (x.player.cash = 3000))
    expect(lifeEventWeight(sea, 'big_catch')).toBe(0.5)
    expect(lifeEventWeight(sea, 'poor_catch')).toBe(2)
    expect(lifeEventWeight(valley, 'rockfall')).toBe(0.5)
    expect(lifeEventWeight(valley, 'vein')).toBe(2)
  })

  test('ほかの土地の町の出来事が起きると、ニュースに届き、次の3年は店の客足 ×1.1（理由 land、rules §21.4）', () => {
    // Born by the sea, the town's new station and the valley's spring are news from other lands
    const station = resolvingIn('sea', 'new_station', 0)
    expect(station.news).toContainEqual({ kind: 'land', eventId: 'new_station', text: otherLandNewsLine('new_station') })
    expect(station.player.landNewsAge).toBe(station.age)
    expect(resolvingIn('town', 'new_spring', 0).news.some((n) => n.kind === 'land' && n.eventId === 'new_spring')).toBe(true)
    // The land's own town event, an outcome that did not happen, or a storm, is not news from elsewhere
    for (const n of [resolvingIn('sea', 'new_route', 0), resolvingIn('sea', 'new_station', 1), resolvingIn('town', 'storm', 0), resolvingIn('valley', 'lumistone', 0)]) {
      expect(n.news.some((x) => x.kind === 'land')).toBe(false)
      expect(n.player.landNewsAge).toBeNull()
    }
    // A sea life hears of the lumistone found in the valley
    expect(resolvingIn('sea', 'lumistone', 0).player.landNewsAge).not.toBeNull()

    // The next time advance only: the shop's flow takes ×1.1
    const plan = { work: 5, study: 0, network: 0, side: 0, shop: 5, studyFocus: 'tech' } as const
    const shop = act(openShop(calm('novaria', (x) => ((x.player.cash = 9000), (x.player.landNewsAge = x.age))), 'diner'), { type: 'SET_PLAN', plan })
    expect(shopProjection(shop)!.shops[0].flowFactors).toContainEqual({ source: 'land', id: 'land', multiplier: 1.1 })
    const after = advance(shop)
    expect(after.lastReport!.shops[0].flowFactors).toContainEqual({ source: 'land', id: 'land', multiplier: 1.1 })
    expect(shopProjection(after)!.shops[0].flowFactors.some((f) => f.source === 'land')).toBe(false)
  })

  test('ほかの土地へ移り住める：費用と人脈の減りは引っ越しと同じ、町がその土地のものになり活気は 30 から（rules §21.4）', () => {
    const s = bornIn('sea', (x) => {
      x.player.cash = 2000
      x.player.network = 50
      x.world.otherTowns.valley!.vigor = 64
    })
    const seaTown = s.world.town
    const valleyTown = s.world.otherTowns.valley!
    const moved = act(s, lifeAction('move', 'valley'))
    expect(moved.player.land).toBe('valley')
    expect(moved.player.birthLand).toBe('sea')
    expect(moved.player.region).toBe(s.player.region)
    expect(moved.player.cash).toBe(2000 - moveCost(s))
    expect(moved.player.network).toBe(50 - Math.floor(50 * 0.2))
    // The valley's town as the world left it, now lived in; the sea's waits in the other towns
    expect(moved.world.town).toEqual({ ...valleyTown, vigor: 30 })
    expect(moved.world.otherTowns.sea).toEqual(seaTown)
    expect(moved.world.otherTowns.valley).toBeUndefined()
    expect(moved.world.otherTowns.town).toEqual(s.world.otherTowns.town)
    expect(errorCode(s, lifeAction('move', 'sea'))).toBe('SAME_LAND')
    expect(errorCode(moved, lifeAction('move', 'town'))).toBe('ALREADY_DONE')
    const owner = act(s, { type: 'TOWN_ACTION', tileId: LANDS.sea.layout.indexOf('homes'), op: 'buy' })
    expect(errorCode(owner, lifeAction('move', 'town'))).toBe('TILE_OWNED')
    expect(errorCode(bornIn('sea', (x) => (x.player.cash = 10)), lifeAction('move', 'town'))).toBe('INSUFFICIENT_CASH')
  })

  test('土地の出来事は、海なら大漁・不漁、谷なら落石・鉱脈だけが候補になる（rules §21.3）', () => {
    const ids = ['big_catch', 'poor_catch', 'rockfall', 'vein'] as const
    const eligible = (land: LandId) => {
      const ctx = eventContext(
        bornIn(land, (x) => {
          x.player.cash = 3000
          x.player.jobId = 'clerk'
          x.player.tiles = [{ tileId: LANDS[land].layout.indexOf('homes'), boughtAge: 20, price: 900, damage: 0, use: 'live' }]
        }),
      )
      return ids.filter((id) => LIFE_EVENTS[id].condition(ctx))
    }
    expect(eligible('sea')).toEqual(['big_catch', 'poor_catch'])
    expect(eligible('valley')).toEqual(['rockfall', 'vein'])
    expect(eligible('town')).toEqual([])
    expect(LIFE_EVENTS.big_catch.size).toBe('small')
    expect(LIFE_EVENTS.poor_catch.size).toBe('big')
    expect(LIFE_EVENTS.rockfall.size).toBe('small')
    expect(LIFE_EVENTS.vein.size).toBe('big')
  })

  test('大漁は年収の 20% とつながり +3。落石は健康 −5 と住むマスの傷み +20（rules §21.3）', () => {
    const sea = bornIn('sea', (x) => (x.player.jobId = 'clerk'))
    const ev = withEvent(sea, 'big_catch')
    const x = Math.floor(salaryAt(sea, 'clerk', sea.player.rank) * 0.2)
    expect(ev.player.decision!.amount).toBe(x)
    const shared = choose(ev, 'share')
    expect(shared.player.cash).toBe(sea.player.cash + x)
    expect(shared.player.pillars.bonds).toBe(sea.player.pillars.bonds + 3)

    const home = LANDS.valley.layout.indexOf('homes')
    const valley = bornIn('valley', (x) => {
      x.player.tiles = [
        { tileId: home - 1, boughtAge: 20, price: 900, damage: 0, use: 'none' },
        { tileId: home, boughtAge: 20, price: 900, damage: 10, use: 'live' },
      ]
    })
    const cleared = choose(withEvent(valley, 'rockfall'), 'clear')
    expect(cleared.player.pillars.health).toBe(valley.player.pillars.health - 5)
    expect(cleared.player.tiles.map((t) => t.damage)).toEqual([0, 30])
    // Without a tile of one's own the rockfall does not come (rules §21.3, f25753e)
    expect(LIFE_EVENTS.rockfall.condition(eventContext(bornIn('valley')))).toBe(false)
  })

  test('不漁：耐えると仕事 ×0.8 を2ターン、移るとこのターンかぎりほかの土地への引っ越しが無料（rules §21.3）', () => {
    const sea = bornIn('sea', (x) => ((x.player.cash = 2000), (x.player.jobId = 'clerk')))
    const endured = choose(withEvent(sea, 'poor_catch'), 'endure')
    expect(endured.player.modifiers).toContainEqual({ target: 'work', multiplier: 0.8, turnsLeft: 2 })
    const leaving = choose(withEvent(sea, 'poor_catch'), 'move')
    expect(leaving.player.modifiers).toEqual(sea.player.modifiers)
    expect(landMoveCost(leaving)).toBe(0)
    expect(moveCost(leaving)).toBe(moveCost(sea))
    const moved = act(leaving, lifeAction('move', 'valley'))
    expect(moved.player.cash).toBe(leaving.player.cash)
    // A region move costs as before, and the free move lasts only this turn
    expect(act(leaving, lifeAction('move', 'city')).player.cash).toBe(leaving.player.cash - moveCost(sea))
    expect(landMoveCost(advance(leaving))).toBe(moveCost(sea))
  })

  test('鉱脈は起業の出資と同じ形：X を払い、3回の時間進行のあと結果が出る（rules §15.7.4・§21.3）', () => {
    const valley = bornIn('valley', (x) => (x.player.cash = 3000))
    const ev = withEvent(valley, 'vein', 0.5, 0.01)
    const x = ev.player.decision!.amount!
    expect(x).toBeGreaterThanOrEqual(500)
    expect(x).toBeLessThanOrEqual(1500)
    const invested = choose(ev, 'invest')
    expect(invested.player.cash).toBe(3000 - x)
    expect(invested.player.investment).toMatchObject({ amount: x, turnsLeft: 3 })
    expect(LIFE_EVENTS.vein.condition(eventContext(invested))).toBe(false)
    expect(choose(ev, 'decline').player.cash).toBe(3000)
  })
})

describe('暮らしの小さな出来事（rules §15.7.6）', () => {
  const NEW_SMALL = ['reunion', 'checkup_flag', 'local_role', 'hobby_club'] as const
  const atAge = (age: number) =>
    calm('novaria', (x) => {
      x.age = age
      x.player.cash = 1000
    })
  const eligibleAt = (age: number) => NEW_SMALL.filter((id) => LIFE_EVENTS[id].condition(eventContext(atAge(age))))

  test('4つとも小で、同窓会は35歳から、健診の数値は50歳から、世話役は55歳から、趣味の会は60歳から候補になる', () => {
    for (const id of NEW_SMALL) expect(LIFE_EVENTS[id].size).toBe('small')
    expect(eligibleAt(32)).toEqual([])
    expect(eligibleAt(35)).toEqual(['reunion'])
    expect(eligibleAt(50)).toEqual(['reunion', 'checkup_flag'])
    expect(eligibleAt(56)).toEqual(['reunion', 'checkup_flag', 'local_role'])
    expect(eligibleAt(62)).toEqual(['reunion', 'checkup_flag', 'local_role', 'hobby_club'])
  })

  test('店もマスも持たない町の71歳にも、小の出来事の候補がある（backlog F-4）', () => {
    const retired = atAge(71)
    const ctx = eventContext(retired)
    expect(retired.player.shops).toEqual([])
    expect(retired.player.tiles).toEqual([])
    const small = LIFE_EVENT_IDS.filter((id) => LIFE_EVENTS[id].size === 'small' && LIFE_EVENTS[id].condition(ctx))
    expect(small).toEqual(expect.arrayContaining([...NEW_SMALL]))
  })

  test('同窓会：顔を出すと現金 −100・つながり +6・人脈 +3、見送るとやりがい +2', () => {
    const s = atAge(44)
    const go = choose(withEvent(s, 'reunion'), 'attend')
    expect(go.player.cash).toBe(1000 - 100)
    expect(go.player.pillars.bonds).toBe(40 + 6)
    expect(go.player.network).toBe(s.player.network + 3)
    const skip = choose(withEvent(s, 'reunion'), 'skip')
    expect(skip.player.cash).toBe(1000)
    expect(skip.player.pillars.purpose).toBe(50 + 2)
  })

  test('健診の数値：暮らしを改めると現金 −100・健康 +6、様子を見ると健康 −4', () => {
    const s = atAge(53)
    const fix = choose(withEvent(s, 'checkup_flag'), 'change')
    expect(fix.player.cash).toBe(1000 - 100)
    expect(fix.player.pillars.health).toBe(50 + 6)
    const wait = choose(withEvent(s, 'checkup_flag'), 'wait')
    expect(wait.player.cash).toBe(1000)
    expect(wait.player.pillars.health).toBe(50 - 4)
  })

  test('世話役：引き受けるとやりがい +8・つながり +5・健康 −3、断ると健康 +2・つながり −2', () => {
    const s = atAge(68)
    const take = choose(withEvent(s, 'local_role'), 'accept')
    expect(take.player.pillars).toEqual({ health: 50 - 3, purpose: 50 + 8, bonds: 40 + 5 })
    const no = choose(withEvent(s, 'local_role'), 'decline')
    expect(no.player.pillars).toEqual({ health: 50 + 2, purpose: 50, bonds: 40 - 2 })
  })

  test('趣味の会：入ると現金 −100・健康 +5・つながり +5、一人で楽しむとやりがい +4', () => {
    const s = atAge(71)
    const join = choose(withEvent(s, 'hobby_club'), 'join')
    expect(join.player.cash).toBe(1000 - 100)
    expect(join.player.pillars).toEqual({ health: 50 + 5, purpose: 50, bonds: 40 + 5 })
    const alone = choose(withEvent(s, 'hobby_club'), 'alone')
    expect(alone.player.cash).toBe(1000)
    expect(alone.player.pillars).toEqual({ health: 50, purpose: 50 + 4, bonds: 40 })
  })
})

describe('店を大きくする（rules §20.3）', () => {
  const rich = (patch: (x: GameState) => void = () => {}) =>
    calm('novaria', (x) => {
      x.player.cash = 20000
      patch(x)
    })
  const town = (s: GameState, tileId: number, op: string) => act(s, { type: 'TOWN_ACTION', tileId, op })
  const plan = (shop: number) => ({ work: 10 - shop, study: 0, network: 0, side: 0, shop, studyFocus: 'tech' })
  /** Before-advance economy decides the recession factor of the shop flow; as in §15.3's test. */
  const flowTenths = (after: GameState) => (after.world.economy === 'recession' ? 85 : 100)

  test('店は 3 軒まで開け、4 軒目は ASSET_LIMIT で拒否される', () => {
    let s = openShop(openShop(openShop(rich(), 'diner', 26), 'grocery', 32), 'food_truck', 14)
    expect(s.player.shops.map((x) => x.tileId)).toEqual([26, 32, 14])
    expect(s.player.shops.every((x) => x.staff === 0)).toBe(true)
    s = structuredClone(s)
    s.player.tiles.push({ tileId: 20, boughtAge: 20, price: 1000, damage: 0, use: 'none' })
    expect(errorCode(s, { type: 'TOWN_ACTION', tileId: 20, op: 'shop', shopId: 'diner' })).toBe('ASSET_LIMIT')
  })

  test('ターン結果は純資産を現金・株・町のマス・店に分けて前後で返し、和が純資産になる（rules §12.1、backlog CX-11）', () => {
    let s = openShop(rich(), 'diner', 26)
    s = act(s, { type: 'SET_PORTFOLIO', weights: { tech: 50, energy: 0, construction: 0, consumer: 0, cash: 50 } })
    const parts = (x: GameState) => ({ cash: x.player.cash, stocks: stockValue(x), town: townValue(x), shops: shopsValue(x) })
    const next = advance(s)
    const w = next.lastReport!.worth
    expect(w.before).toEqual(parts(s))
    expect(w.after).toEqual(parts(next))
    const sum = (p: typeof w.before) => p.cash + p.stocks + p.town + p.shops
    expect(sum(w.before)).toBe(next.lastReport!.netWorthBefore)
    expect(sum(w.after)).toBe(next.lastReport!.netWorthAfter)
    expect(w.after.shops).toBe(300)
    expect(w.after.stocks).toBeGreaterThan(0)
    expect(w.after.town).toBeGreaterThan(0)
  })

  test('店のあるマスにもう 1 軒は開けず、状態は変わらない（backlog CX-1）', () => {
    const s = openShop(rich(), 'diner', 26)
    for (const shopId of ['diner', 'grocery']) {
      const r = applyAction(s, { type: 'TOWN_ACTION', tileId: 26, op: 'shop', shopId })
      expect(r.ok).toBe(false)
      if (!r.ok) expect(r.error.code).toBe('ACTION_UNAVAILABLE')
    }
    expect(s.player.shops.map((x) => x.tileId)).toEqual([26])
  })

  test('店の時間は立っている店（最初に開いた店）に入り、ほかの店は人がいないと売上 0 で固定費だけかかる', () => {
    const s = act(openShop(openShop(rich(), 'diner', 26), 'diner', 32), { type: 'SET_PLAN', plan: plan(5) })
    const next = advance(s)
    const [stood, other] = next.lastReport!.shops
    expect(stood).toMatchObject({ tileId: 26, ownHours: 5, hours: 5, staff: 0 })
    expect(stood.sales).toBeGreaterThan(0)
    expect(other).toMatchObject({ tileId: 32, ownHours: 0, hours: 0, sales: 0, fixedCost: 20 * 3, profit: -20 * 3 })
    // 0 hours: the diner's reputation falls 0.1 (1 hour or less)
    expect(next.player.shops[1].reputation).toBe(0.9)
  })

  test('「この店に立つ」で店の時間がその店に移る。すでに立っている店・店のないマスは拒否される', () => {
    const s = act(openShop(openShop(rich(), 'diner', 26), 'grocery', 32), { type: 'SET_PLAN', plan: plan(5) })
    expect(errorCode(s, { type: 'TOWN_ACTION', tileId: 26, op: 'stand' })).toBe('ACTION_UNAVAILABLE')
    expect(errorCode(s, { type: 'TOWN_ACTION', tileId: 1, op: 'stand' })).toBe('NOT_OWNED')
    const moved = town(s, 32, 'stand')
    expect(moved.player.shops.map((x) => x.tileId)).toEqual([32, 26])
    const r = advance(moved).lastReport!.shops
    expect(r.find((x) => x.tileId === 32)).toMatchObject({ ownHours: 5 })
    expect(r.find((x) => x.tileId === 26)).toMatchObject({ ownHours: 0, sales: 0 })
  })

  test('人は店ごとに 2 人まで雇え、手放せる。3 人目と、いない人を手放すのは拒否される', () => {
    let s = openShop(rich(), 'diner', 26)
    expect(errorCode(s, { type: 'TOWN_ACTION', tileId: 26, op: 'let_go' })).toBe('ACTION_UNAVAILABLE')
    s = town(town(s, 26, 'hire'), 26, 'hire')
    expect(s.player.shops[0].staff).toBe(2)
    expect(s.player.cash).toBe(20000 - 1000) // no pay up front
    expect(errorCode(s, { type: 'TOWN_ACTION', tileId: 26, op: 'hire' })).toBe('ACTION_UNAVAILABLE')
    expect(town(s, 26, 'let_go').player.shops[0].staff).toBe(1)
  })

  test('雇った人は 1 人 4 時間・能力 3 で働く。売上は時間と能力の加重平均の式、人件費は年 90 を固定費に足す', () => {
    // Own 5 hours at social 2, one person: shop hours 9, ability (5×2 + 4×3)/9
    const s = town(act(openShop(rich(), 'diner', 26), { type: 'SET_PLAN', plan: plan(5) }), 26, 'hire')
    const next = advance(s)
    const r = next.lastReport!.shops[0]
    expect(r).toMatchObject({ hours: 9, ownHours: 5, staff: 1, reputationAfter: 1.1 })
    // 9 × (21 + 4 × 22/9) = 9 × 21 + 4 × 22 = 277, × reputation 1.1 × flow
    const yearSales = Math.floor((277 * 11 * flowTenths(next)) / 1000)
    expect(r.sales).toBe(yearSales * 3)
    expect(r.fixedCost).toBe((20 + 90) * 3)
    expect(r.profit).toBe((yearSales - 110) * 3)
  })

  test('評判は雇った人を含む店の時間で動き、65 歳を過ぎて自分の時間がなくても店は回る', () => {
    const old = rich((x) => (x.age = 68))
    let s = town(openShop(old, 'diner', 26), 26, 'hire')
    expect(s.player.plan.shop).toBe(0)
    const next = advance(s)
    const r = next.lastReport!.shops[0]
    // 4 hours ≥ 3: the diner's reputation grows; sales from the hired person alone: 4 × 21 + 4 × 4 × 3 = 132
    expect(r).toMatchObject({ hours: 4, ownHours: 0, reputationAfter: 1.1 })
    expect(r.sales).toBe(Math.floor((132 * 11 * flowTenths(next)) / 1000) * 3)
    s = town(s, 26, 'let_go')
    expect(advance(s).player.shops[0].reputation).toBe(0.9)
  })

  test('のれん分け：同じ種類の 2 軒目は 1.0 ＋ (一番高い評判 − 1.0) × 0.5 で開き、商店を営む家庭は +0.1 を重ねる', () => {
    const famous = (origin: 'modest' | 'middle') => {
      const s = openShop(rich((x) => (x.player.originId = origin)), 'diner', 26)
      s.player.shops[0].reputation = 2
      return s
    }
    expect(openShop(famous('middle'), 'diner', 32).player.shops[1].reputation).toBe(1.5)
    expect(openShop(famous('modest'), 'diner', 32).player.shops[1].reputation).toBe(1.6)
    // Another kind opens as usual
    expect(openShop(famous('middle'), 'grocery', 32).player.shops[1].reputation).toBe(1)
  })

  test('のれん分けの評判は小数第 3 位も残り、売上の式に効く（backlog CX-5）', () => {
    const s = openShop(rich(), 'grocery', 26)
    s.player.shops[0].reputation = 1.05
    // 1.0 + (1.05 − 1.0) × 0.5 = 1.025, not cut to 1.02
    expect(openShop(s, 'grocery', 32).player.shops[1].reputation).toBeCloseTo(1.025, 9)
  })

  test('立つ店を何度切り替えても、ほかの店は開いた順のまま並び、閉めると開いた順で次の店に立つ（backlog CX-3）', () => {
    let s = act(openShop(openShop(openShop(rich(), 'diner', 26), 'diner', 32), 'grocery', 14), { type: 'SET_PLAN', plan: plan(4) })
    s = town(town(s, 32, 'stand'), 14, 'stand')
    expect(s.player.shops.map((x) => x.tileId)).toEqual([14, 26, 32])
    const closed = closeShopAt(s, 14)
    expect(closed.player.shops.map((x) => x.tileId)).toEqual([26, 32])
    expect(advance(closed).lastReport!.shops.find((x) => x.tileId === 26)).toMatchObject({ ownHours: 4 })
  })

  test('立っている店を閉めると次の店に立ち、店の時間はそのまま。最後の店を閉めると仕事に移る。雇った人も離れる', () => {
    let s = act(openShop(openShop(rich(), 'diner', 26), 'grocery', 32), { type: 'SET_PLAN', plan: plan(4) })
    s = town(s, 32, 'hire')
    const first = closeShopAt(s, 26)
    expect(first.player.shops.map((x) => x.tileId)).toEqual([32])
    expect(first.player.plan).toMatchObject({ work: 6, shop: 4 })
    expect(first.player.cash).toBe(s.player.cash + 300)
    const last = closeShopAt(first, 32)
    expect(last.player.shops).toEqual([])
    expect(last.player.plan).toMatchObject({ work: 10, shop: 0 })
    // Reopening there starts with nobody hired
    expect(openShop(last, 'grocery', 32).player.shops[0].staff).toBe(0)
  })

  test('常連の出来事の評判は立っている店に効く', () => {
    let s = openShop(openShop(rich(), 'diner', 26), 'grocery', 32)
    s = town(s, 32, 'stand')
    const after = choose(withEvent(s, 'regulars'), 'usual')
    expect(after.player.shops.find((x) => x.tileId === 32)!.reputation).toBe(1.1)
    expect(after.player.shops.find((x) => x.tileId === 26)!.reputation).toBe(1)
  })

  test('店を継ぐ話は店が 3 軒未満なら選べ、3 軒なら出ない', () => {
    const ready = (x: GameState) => (x.player.skills.social = 5)
    const one = openShop(rich(ready), 'diner', 26)
    expect(LIFE_EVENTS.shop_offer.condition(eventContext(one))).toBe(true)
    const three = openShop(openShop(one, 'grocery', 32), 'food_truck', 20)
    expect(LIFE_EVENTS.shop_offer.condition(eventContext(three))).toBe(false)
  })

  test('町の活気は自分の店 1 軒につき +2（何軒でも数える）', () => {
    const s = openShop(openShop(rich(), 'diner', 26), 'grocery', 32)
    const steps = advance(s).lastReport!.town.vigor.steps
    expect(steps).toContainEqual({ reason: 'ownShops', amount: 4 })
  })
})

describe('人と家族（rules §20.4）', () => {
  const together = (patch: (x: GameState) => void = () => {}) =>
    calm('novaria', (x) => {
      x.age = 32
      x.player.cash = 5000
      x.player.partner = { status: 'living', since: 26, income: 200, personId: 'sou', type: 'local' }
      patch(x)
    })
  const steps = (s: GameState) => s.lastReport!.pillars.steps.map((x) => [x.pillar, x.reason, x.amount])

  test('相手との波乱 4 つは、一緒に暮らしている間だけ起きる', () => {
    const ids: LifeEventId[] = ['partner_transfer', 'partner_quarrel', 'partner_dream', 'partner_illness']
    const ctx = eventContext(together())
    for (const id of ids) {
      expect(LIFE_EVENTS[id].size).toBe('small')
      expect(LIFE_EVENTS[id].condition(ctx)).toBe(true)
    }
    const dating = eventContext(together((x) => (x.player.partner!.status = 'dating')))
    for (const id of ids) expect(LIFE_EVENTS[id].condition(dating)).toBe(false)
  })

  test('転勤：単身なら つながり −5 で次の 2 ターン相手の年収 ×1.2、仕事を変えてもらうと年収 −50（ずっと）・つながり +3', () => {
    const alone = choose(withEvent(together(), 'partner_transfer'), 'alone')
    expect(alone.player.pillars.bonds).toBe(35)
    const one = advance(alone)
    expect(one.lastReport!.partnerIncome).toBe(240 * 3)
    expect(advance(one).lastReport!.partnerIncome).toBe(240 * 3)
    expect(advance(advance(one)).lastReport!.partnerIncome).toBe(200 * 3)
    const change = choose(withEvent(together(), 'partner_transfer'), 'change')
    expect(change.player.partner!.income).toBe(150)
    expect(change.player.pillars.bonds).toBe(43)
  })

  test('けんか：旅行に誘うのは対人 5 以上のときだけ選べ、現金 −200・つながり +8', () => {
    const low = withEvent(together(), 'partner_quarrel')
    expect(low.player.decision!.options.find((o) => o.id === 'trip')!.available).toBe(false)
    const high = choose(withEvent(together((x) => (x.player.skills.social = 5)), 'partner_quarrel'), 'trip')
    expect(high.player.cash).toBe(5000 - 200)
    expect(high.player.pillars.bonds).toBe(48)
  })

  test('相手のやりたいこと：中身は相手の型で変わり、応援すると 現金 −300・やりがい +3・年収 +50（ずっと）', () => {
    const venture = withEvent(together((x) => (x.player.partner!.type = 'venture')), 'partner_dream')
    expect(venture.player.decision!.amount).toBe(1)
    const support = choose(venture, 'support')
    expect(support.player.cash).toBe(4700)
    expect(support.player.pillars.purpose).toBe(53)
    expect(support.player.partner!.income).toBe(250)
  })

  test('相手の体調：自分で看ると次の 1 ターン仕事 ×0.8・つながり +5、治療を頼むと現金 −400', () => {
    const care = choose(withEvent(together(), 'partner_illness'), 'care')
    expect(care.player.modifiers).toContainEqual({ target: 'work', multiplier: 0.8, turnsLeft: 1 })
    expect(care.player.pillars.bonds).toBe(45)
    expect(choose(withEvent(together(), 'partner_illness'), 'treat').player.cash).toBe(4600)
  })

  test('結婚：交際 2 ターン以上で選べ、一緒に暮らすのと同じ効果に 現金 −300・つながり +15。人生の記録に残る', () => {
    const dating = (since: number) =>
      calm('novaria', (x) => {
        x.age = 32
        x.player.cash = 5000
        x.player.partner = { status: 'dating', since, income: 0, personId: 'sou', type: 'local' }
      })
    expect(withEvent(dating(29), 'move_in').player.decision!.options.find((o) => o.id === 'marry')!.available).toBe(false)
    const s = withEvent(dating(26), 'move_in')
    const married = choose(s, 'marry')
    expect(married.player.partner).toMatchObject({ status: 'living', married: true, income: s.player.decision!.amount })
    expect(married.player.cash).toBe(4700)
    expect(married.player.pillars.bonds).toBe(55)
    expect(married.lifeLog.some((l) => l.text.includes('結婚した'))).toBe(true)
    expect(choose(s, 'live').player.partner!.married).not.toBe(true)
  })

  test('子ども：一緒に暮らし 25〜45 歳・3 人未満で起き、迎えると名前は金額の乱数で決まる', () => {
    const ctx = (patch: (x: GameState) => void) => eventContext(together(patch))
    expect(LIFE_EVENTS.child.condition(ctx(() => {}))).toBe(true)
    expect(LIFE_EVENTS.child.condition(ctx((x) => (x.age = 47)))).toBe(false)
    expect(LIFE_EVENTS.child.condition(ctx((x) => (x.player.partner!.status = 'dating')))).toBe(false)
    const three = (x: GameState) => (x.player.children = [0, 1, 2].map((i) => ({ nameIndex: i, bornAge: 26, path: null, shopTileId: null })))
    expect(LIFE_EVENTS.child.condition(ctx(three))).toBe(false)
    const born = choose(withEvent(together(), 'child', 0.99), 'welcome')
    expect(born.player.children).toEqual([{ nameIndex: 7, bornAge: 32, path: null, shopTileId: null }])
    expect(choose(withEvent(together(), 'child', 0), 'welcome').player.children[0].nameIndex).toBe(0)
    // Unlike other events (twice a life), the child event can come a third time, not a fourth
    const past = (id: LifeEventId, n: number) =>
      together((x) => (x.player.lifeEvents = Array.from({ length: n }, () => ({ eventId: id, age: 20, optionId: null, links: [], origins: {} }))))
    expect(canRecur(past('child', 2), 'child')).toBe(true)
    expect(canRecur(past('child', 3), 'child')).toBe(false)
    expect(canRecur(past('partner_quarrel', 2), 'partner_quarrel')).toBe(false)
  })

  test('20 歳未満の子どもは 1 人につき生活費 +25%（一緒に暮らす ×1.5 に足す）、つながり +2・やりがい +1 は何人でも 1 回', () => {
    const base = together()
    const kids = (n: number) =>
      together((x) => (x.player.children = Array.from({ length: n }, (_, i) => ({ nameIndex: i, bornAge: 30, path: null, shopTileId: null }))))
    // living cost ∝ (1.5 + 0.25 n)
    expect(annualLivingCost(kids(2))).toBe(Math.floor((annualLivingCost(base) * 20) / 15))
    const s = steps(advance(kids(2)))
    expect(s).toContainEqual(['bonds', 'childrenYoung', 2])
    expect(s).toContainEqual(['purpose', 'childrenYoung', 1])
    expect(s.filter((x) => x[1] === 'childrenYoung')).toHaveLength(2)
    // A grown child no longer costs (born 12 years before 32 + 3 → 23 at the next age)
    const grown = together((x) => (x.player.children = [{ nameIndex: 0, bornAge: 10, path: 'own_way', shopTileId: null }]))
    expect(annualLivingCost(grown)).toBe(annualLivingCost(base))
  })

  test('子どもが 20 歳になるターンは、出来事の抽選の代わりに「子の進路」が出る。個人の乱数の進み方は変わらない', () => {
    const child = (x: GameState) => (x.player.children = [{ nameIndex: 3, bornAge: 15, path: null, shopTileId: null }])
    const s = advance(together(child))
    expect(s.player.decision).toMatchObject({ kind: 'event', eventId: 'child_path', amount: 3 })
    const without = advance(together())
    expect(s.personalRng).toBe(without.personalRng)
    expect(s.worldRng).toBe(without.worldRng)
    // 好きな道へ：つながり +3
    const own = choose(s, 'own_way')
    expect(own.player.children[0].path).toBe('own_way')
    expect(own.player.pillars.bonds).toBe(s.player.pillars.bonds + 3)
  })

  test('店を手伝う子どもは、空きのある店（立っている店から）に人件費なし・能力 4 で入り、近くにいる間つながり +1', () => {
    const child = (x: GameState) => (x.player.children = [{ nameIndex: 0, bornAge: 15, path: null, shopTileId: null }])
    // No shop: the option cannot be chosen
    const noShop = advance(together(child))
    expect(noShop.player.decision!.options.find((o) => o.id === 'help_shop')!.available).toBe(false)
    let s = act(openShop(together(child), 'diner', 26), { type: 'SET_PLAN', plan: { work: 5, study: 0, network: 0, side: 0, shop: 5, studyFocus: 'tech' } })
    s = choose(advance(s), 'help_shop')
    expect(s.player.shops[0]).toMatchObject({ staff: 0, family: 1 })
    expect(s.player.children[0]).toMatchObject({ path: 'help_shop', shopTileId: 26 })
    // One more hired person fills the shop (2 places)
    s = act(s, { type: 'TOWN_ACTION', tileId: 26, op: 'hire' })
    expect(errorCode(s, { type: 'TOWN_ACTION', tileId: 26, op: 'hire' })).toBe('ACTION_UNAVAILABLE')
    const next = advance(s)
    const r = next.lastReport!.shops[0]
    // Own 5 h at social 2, the hired 4 h at 3, the child 4 h at 4: 13 × 21 + 4 × (10 + 12 + 16)
    expect(r.hours).toBe(13)
    // × the reputation and flow the statement shows (the shop has grown for two turns; its vigor moves the flow)
    expect(r.sales).toBe(Math.floor((13 * 21 + 4 * 38) * r.reputationAfter * r.flow) * 3)
    expect(r.fixedCost).toBe((20 + 90) * 3) // the child takes no pay
    expect(steps(next)).toContainEqual(['bonds', 'childNear', 1])
  })

  test('残したもの（結果画面の本番の関数）：店を手伝う子は継いだと語る。閉めた店・同じマスで開き直した店は継がない（§20.4.4）', () => {
    const child = (x: GameState) => (x.player.children = [{ nameIndex: 0, bornAge: 15, path: null, shopTileId: null }])
    let s = act(openShop(together(child), 'diner', 26), { type: 'SET_PLAN', plan: { work: 5, study: 0, network: 0, side: 0, shop: 5, studyFocus: 'tech' } })
    s = choose(advance(s), 'help_shop')
    const district = districtName(s, s.world.town.layout[26])
    expect(legacyLines(s)).toEqual([`娘のミナが${district}の${SHOPS.diner.name}を継いだ`, '残したもの：町のマス 1・店 1 軒・子ども 1 人'])
    const closed = closeShopAt(s, 26)
    expect(legacyLines(closed)).toEqual(['残したもの：町のマス 1・子ども 1 人'])
    const reopened = openShop(closed, 'diner', 26)
    expect(legacyLines(reopened)).toEqual(['残したもの：町のマス 1・店 1 軒・子ども 1 人'])
    expect(legacyLines(calm('novaria'))).toEqual([])
  })

  test('孫：55 歳以上で 20 歳以上の子どもがいると起き、会いに行くと 現金 −100・つながり +8。以後つながり 毎ターン +1', () => {
    const old = (bornAge: number) =>
      together((x) => {
        x.age = 56
        x.player.children = [{ nameIndex: 0, bornAge, path: 'own_way', shopTileId: null }]
      })
    expect(LIFE_EVENTS.grandchild.condition(eventContext(old(30)))).toBe(true)
    expect(LIFE_EVENTS.grandchild.condition(eventContext(old(40)))).toBe(false)
    const visit = choose(withEvent(old(30), 'grandchild'), 'visit')
    expect(visit.player.grandchildren).toBe(1)
    expect(visit.player.cash).toBe(4900)
    expect(visit.player.pillars.bonds).toBe(48)
    expect(steps(advance(visit))).toContainEqual(['bonds', 'grandchildren', 1])
  })
})
