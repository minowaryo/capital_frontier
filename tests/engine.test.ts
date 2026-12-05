import { describe, expect, test } from 'vitest'
import { EVENTS, INDUSTRY_IDS, JOBS, ORIGINS, RANKS } from '../src/data/rules.ts'
import {
  annualSalary,
  applyAction,
  createGame,
  currentEras,
  eraEffects,
  lifeScores,
  netWorth,
  pendingEvents,
} from '../src/engine/game.ts'
import type { Action, EventRecord, GameState, NationId } from '../src/engine/types.ts'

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

/** Resolves a pending personal event: the passive choice keeps things simple, the active one takes risks. */
function decide(s: GameState, style: 'passive' | 'active'): GameState {
  const d = s.player.decision
  if (!d) return s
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
    plan: { work: 5 - side + 2, study: 2, network: 1, side, studyFocus: next.age < 40 ? 'tech' : 'social' },
  })
  for (const jobId of ['rnd', 'planning', 'engineer', 'analyst', 'sales']) {
    const r = applyAction(next, { type: 'CHANGE_JOB', jobId })
    if (r.ok) {
      next = r.state
      break
    }
  }
  const qty = Math.floor(next.player.cash / 2 / (next.world.prices.tech * 1.02))
  if (qty > 0) next = act(next, { type: 'BUY_STOCK', industryId: 'tech', quantity: qty })
  return next
}

const seeds = Array.from({ length: 40 }, (_, i) => `seed-${i}`)

function seedIn(nation: NationId): string {
  return Array.from({ length: 200 }, (_, i) => `n-${i}`).find((x) => createGame(x).world.nationId === nation)!
}

/** A fresh game with fixed skills and no era in effect, for formula checks. */
function fixture(nation: NationId, patch: (s: GameState) => void = () => {}): GameState {
  const s = structuredClone(createGame(seedIn(nation)))
  s.world.trends = []
  s.world.shifts = []
  s.player.skills = { finance: 2, tech: 2, social: 2 }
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
    expect(errorCode(s, { type: 'BUY_STOCK', industryId: 'tech', quantity: 1 })).toBe('GAME_FINISHED')
    expect(
      errorCode(s, { type: 'SET_PLAN', plan: { work: 10, study: 0, network: 0, side: 0, studyFocus: 'tech' } }),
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
    const busy = act(s, { type: 'SET_PLAN', plan: { work: 10, study: 0, network: 0, side: 0, studyFocus: 'tech' } })
    expect(advance(busy).lastReport!.salary).toBe(Math.floor((300 * 9 * 10) / (10 * 8)) * 3)
    // Work 0 hours: no salary
    const idle = act(s, { type: 'SET_PLAN', plan: { work: 0, study: 10, network: 0, side: 0, studyFocus: 'tech' } })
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
    plan: { work: 8, study: 2, network: 0, side: 0, studyFocus: 'tech', ...p },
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
    expect(x.player.plan).toEqual({ work: 4, study: 3, network: 3, side: 0, studyFocus: 'tech' })
  })

  test('TRAIN_SKILL は廃止され DEPRECATED を返す', () => {
    expect(errorCode(s, { type: 'TRAIN_SKILL', skillId: 'tech' })).toBe('DEPRECATED')
  })
})

describe('学習・人脈・副業（rules §4.2, §4.3, §5.3）', () => {
  test('学習時間が経験値になり、今の値に達すると+1して余りを持ち越す（複数段もある）', () => {
    const s = fixture('solania', (x) => {
      x.player.skills.tech = 2
      x.player.plan = { work: 0, study: 10, network: 0, side: 0, studyFocus: 'tech' }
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
      x.player.plan = { work: 0, study: 10, network: 0, side: 0, studyFocus: 'social' }
    })
    const next = advance(s)
    expect(next.player.skills.social).toBe(10)
    expect(next.player.studyXp.social).toBe(0)
  })

  test('人脈 = min(100, floor(人脈×0.9) + floor(人脈時間×(5+0.5×対人)))', () => {
    const s = fixture('solania', (x) => {
      x.player.network = 55
      x.player.skills.social = 3
      x.player.plan = { work: 7, study: 0, network: 3, side: 0, studyFocus: 'social' }
    })
    // floor(49.5)=49 + floor(3×6.5)=19 → 68
    expect(advance(s).player.network).toBe(68)
    const full = structuredClone(s)
    full.player.network = 100
    full.player.skills.social = 10
    full.player.plan = { work: 0, study: 0, network: 10, side: 0, studyFocus: 'social' }
    expect(advance(full).player.network).toBe(100)
    const idle = structuredClone(s)
    idle.player.plan = { work: 10, study: 0, network: 0, side: 0, studyFocus: 'social' }
    expect(advance(idle).player.network).toBe(Math.floor((55 * 9) / 10))
  })

  test('副業の年収 = floor(副業時間×(10+6×技術))、3年分が入る', () => {
    const s = fixture('solania', (x) => {
      x.player.skills.tech = 4
      x.player.plan = { work: 6, study: 0, network: 0, side: 4, studyFocus: 'tech' }
    })
    expect(advance(s).lastReport!.sideIncome).toBe(Math.floor(4 * (10 + 6 * 4)) * 3)
  })

  test('独立中は仕事時間も副業として数え、副業倍率が1.5倍（65歳以上は倍率も仕事時間もなし）', () => {
    const s = fixture('solania', (x) => {
      x.player.skills.tech = 5
      x.player.jobId = 'independent'
      x.player.plan = { work: 8, study: 0, network: 0, side: 2, studyFocus: 'tech' }
    })
    const r = advance(s).lastReport!
    expect(r.salary).toBe(0)
    expect(r.sideIncome).toBe(Math.floor((10 * (10 + 6 * 5) * 15) / 10) * 3)
    const old = structuredClone(s)
    old.age = 65
    old.player.plan = { work: 0, study: 0, network: 0, side: 10, studyFocus: 'tech' }
    expect(advance(old).lastReport!.sideIncome).toBe(10 * (10 + 6 * 5) * 3)
    const oldWork = structuredClone(old)
    oldWork.player.plan = { work: 10, study: 0, network: 0, side: 0, studyFocus: 'tech' }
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
  const s = fixture('solania')

  test('手数料 = floor(代金 × max(0, 1% − 0.1%×金融))', () => {
    const f0 = fixture('solania', (x) => {
      x.player.skills.finance = 0
      x.player.cash = 1000
    })
    const bought = act(f0, { type: 'BUY_STOCK', industryId: 'consumer', quantity: 3 })
    expect(bought.player.cash).toBe(1000 - 300 - 3)
    const sold = act(bought, { type: 'SELL_STOCK', industryId: 'consumer', quantity: 3 })
    expect(sold.player.cash).toBe(1000 - 3 - 3)
    const f10 = fixture('solania', (x) => {
      x.player.skills.finance = 10
      x.player.cash = 1000
    })
    const roundTrip = act(act(f10, { type: 'BUY_STOCK', industryId: 'tech', quantity: 5 }), {
      type: 'SELL_STOCK',
      industryId: 'tech',
      quantity: 5,
    })
    expect(roundTrip.player.cash).toBe(1000)
  })

  test('同じ価格で往復しても現金は増えない', () => {
    for (let finance = 0; finance <= 10; finance++) {
      for (const q of [1, 7, 33]) {
        const x = fixture('solania', (y) => {
          y.player.skills.finance = finance
          y.player.cash = 5000
        })
        const back = act(act(x, { type: 'BUY_STOCK', industryId: 'energy', quantity: q }), {
          type: 'SELL_STOCK',
          industryId: 'energy',
          quantity: q,
        })
        expect(back.player.cash).toBeLessThanOrEqual(5000)
      }
    }
  })

  test('業種・数量・現金・保有の不正は拒否される', () => {
    expect(errorCode(s, { type: 'BUY_STOCK', industryId: 'gold', quantity: 1 })).toBe('UNKNOWN_INDUSTRY')
    expect(errorCode(s, { type: 'BUY_STOCK', industryId: 'tech', quantity: 0 })).toBe('INVALID_QUANTITY')
    expect(errorCode(s, { type: 'BUY_STOCK', industryId: 'tech', quantity: 1.5 })).toBe('INVALID_QUANTITY')
    expect(errorCode(s, { type: 'BUY_STOCK', industryId: 'tech', quantity: 1_000_000 })).toBe('INSUFFICIENT_CASH')
    expect(errorCode(s, { type: 'SELL_STOCK', industryId: 'tech', quantity: 1 })).toBe('INSUFFICIENT_HOLDINGS')
  })

  test('代金ちょうどでも手数料が払えなければ買えない', () => {
    const x = fixture('solania', (y) => {
      y.player.skills.finance = 0
      y.player.cash = 500
    })
    expect(errorCode(x, { type: 'BUY_STOCK', industryId: 'tech', quantity: 5 })).toBe('INSUFFICIENT_CASH')
    expect(errorCode(x, { type: 'BUY_STOCK', industryId: 'tech', quantity: 4 })).toBeNull()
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
    applyAction(s, { type: 'BUY_STOCK', industryId: 'tech', quantity: 1_000_000 })
    applyAction(s, { type: 'CHANGE_JOB', jobId: 'rnd' })
    applyAction(s, { type: 'SET_PLAN', plan: { work: 1, study: 1, network: 1, side: 1, studyFocus: 'tech' } })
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
      x.player.plan = { work: 8, study: 0, network: 0, side: 2, studyFocus: 'tech' }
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
      act(s, { type: 'SET_PLAN', plan: { work: 8, study: 2, network: 0, side: 0, studyFocus: 'finance' } }),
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
    expect(next.player.decision).toBeNull()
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
      s.player.plan = { work: 0, study: 0, network: 10, side: 0, studyFocus: 'social' }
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
        s.player.plan = { work: 10 - (network ? 10 : 0), study: 0, network: network ? 10 : 0, side: 0, studyFocus: 'tech' }
        if (advance(s).player.decision?.kind === 'offer') offers++
      }
      return offers / n
    }
    expect(rate(0)).toBe(0)
    expect(Math.abs(rate(100) - 0.25)).toBeLessThan(0.05)
  })

  test('65歳以上では個人イベントは起きない', () => {
    for (let i = 0; i < 60; i++) {
      const s = structuredClone(createGame(`old-${i}`))
      s.age = 62
      s.world.shifts = [{ shiftId: 'ai_spread', stage: 3, turnsToNext: null, startAge: 20 }]
      s.player.network = 100
      expect(advance(s).player.decision).toBeNull()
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
        s.player.plan = { work: 10 - (network ? 10 : 0), study: 0, network: network ? 10 : 0, side: 0, studyFocus: 'social' }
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
          s.player.plan = { work: network ? 0 : 10, study: 0, network: network ? 10 : 0, side: 0, studyFocus: 'social' }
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

  test('全イベントの結果確率の合計は1で、14種すべてが実際に出現する', () => {
    for (const def of Object.values(EVENTS)) {
      expect(def.outcomes.reduce((t, o) => t + o.probability, 0)).toBeCloseTo(1, 10)
    }
    const seen = new Set<string>()
    for (let i = 0; i < 300; i++) for (const h of playToEnd(createGame(`all-${i}`)).world.omenHistory) seen.add(h.eventId)
    expect(seen.size).toBe(Object.keys(EVENTS).length)
    expect(seen.size).toBe(14)
  })

  test('結果の出現率は表の確率どおり（手掛かりの導入で偏らない）', () => {
    let crash = 0
    let n = 0
    for (let i = 0; i < 600; i++) {
      for (const r of playToEnd(createGame(`dist-${i}`)).eventRecords) {
        if (r.eventId !== 'housing_heat') continue
        n++
        if (r.outcomeText === 'バブル崩壊') crash++
      }
    }
    expect(n).toBeGreaterThan(300)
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
      x.player.plan = { work: 10, study: 0, network: 0, side: 0, studyFocus: 'tech' }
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
    })
    expect(act(fee, { type: 'BUY_STOCK', industryId: 'tech', quantity: 10 }).player.cash).toBe(2000 - 1000 - 3)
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
      x.player.plan = { work: 0, study: 0, network: 0, side: 10, studyFocus: 'tech' }
    })
    const next = advance(old)
    expect(next.lastReport!.sideIncome).toBeGreaterThan(next.lastReport!.livingCost)
    expect(next.milestones.map((m) => m.id)).not.toContain('fire')
  })
})
