import { describe, expect, test } from 'vitest'
import { EVENTS, INDUSTRY_IDS, JOBS, ORIGINS } from '../src/data/rules.ts'
import { annualLivingCost, annualSalary, applyAction, createGame, netWorth, pendingEvents } from '../src/engine/game.ts'
import type { Action, EventRecord, GameState } from '../src/engine/types.ts'

function act(state: GameState, action: Action): GameState {
  const result = applyAction(state, action)
  if (!result.ok) throw new Error(`${action.type} rejected: ${result.error.code}`)
  return result.state
}

function errorCode(state: GameState, action: Action): string | null {
  const result = applyAction(state, action)
  return result.ok ? null : result.error.code
}

function playToEnd(state: GameState, perTurn: (s: GameState) => GameState = (s) => s): GameState {
  let s = state
  while (!s.finished) s = act(perTurn(s), { type: 'ADVANCE_TIME' })
  return s
}

/** Per-turn snapshot of everything that belongs to the world stream. */
function worldTrace(start: GameState, perTurn: (s: GameState) => GameState = (s) => s) {
  const trace: unknown[] = []
  let s = start
  while (!s.finished) {
    s = act(perTurn(s), { type: 'ADVANCE_TIME' })
    trace.push({
      worldRng: s.worldRng,
      nation: s.world.nationId,
      economy: s.world.economy,
      prices: s.world.prices,
      activeEvents: s.world.activeEvents,
      news: s.news,
    })
  }
  return trace
}

/** A simple active strategy: train, change jobs when possible, buy affordable stock. */
function activeStrategy(s: GameState): GameState {
  let next = s
  for (const skillId of ['tech', 'finance', 'social']) {
    const r = applyAction(next, { type: 'TRAIN_SKILL', skillId })
    if (r.ok) {
      next = r.state
      break
    }
  }
  for (const jobId of ['engineer', 'analyst', 'sales']) {
    const r = applyAction(next, { type: 'CHANGE_JOB', jobId })
    if (r.ok) {
      next = r.state
      break
    }
  }
  const qty = Math.floor(next.player.cash / 2 / next.world.prices.tech)
  if (qty > 0) next = act(next, { type: 'BUY_STOCK', industryId: 'tech', quantity: qty })
  return next
}

const seeds = Array.from({ length: 40 }, (_, i) => `seed-${i}`)

describe('ゲーム開始', () => {
  test('20歳・事務職で、初期能力は6pt＋出生ボーナス、初期現金は出生どおり', () => {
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
      expect(s.player.cash).toBe(e.cash)
      const { finance, tech, social } = s.player.skills
      expect(finance + tech + social).toBe(6 + e.bonus)
      expect(Math.min(finance, tech, social)).toBeGreaterThanOrEqual(1)
      expect(s.player.skills[e.skill]).toBeGreaterThanOrEqual(1 + e.bonus)
      expect(ORIGINS[s.player.originId].initialCash).toBe(e.cash)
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
    const combos = new Set(seeds.map((seed) => {
      const s = createGame(seed)
      return `${s.world.nationId}/${s.player.originId}`
    }))
    expect(combos.size).toBeGreaterThanOrEqual(6)
  })
})

describe('時間進行', () => {
  test('20回の時間進行で80歳になり終了する', () => {
    let s = createGame('x')
    for (let i = 0; i < 20; i++) {
      expect(s.finished).toBe(false)
      s = act(s, { type: 'ADVANCE_TIME' })
    }
    expect(s.age).toBe(80)
    expect(s.finished).toBe(true)
    expect(s.history).toHaveLength(21)
  })

  test('終了後の行動はすべて拒否される', () => {
    const s = playToEnd(createGame('x'))
    expect(errorCode(s, { type: 'ADVANCE_TIME' })).toBe('GAME_FINISHED')
    expect(errorCode(s, { type: 'BUY_STOCK', industryId: 'tech', quantity: 1 })).toBe('GAME_FINISHED')
  })

  test('給与・生活費が仕様どおり3年分計上される', () => {
    const s = createGame('salary')
    const next = act(s, { type: 'ADVANCE_TIME' })
    const r = next.lastReport!
    expect(r.salary).toBe(annualSalary(s, 'clerk') * 3)
    expect(r.livingCost).toBe(annualLivingCost(s) * 3)
    expect(r.pension).toBe(0)
    expect(next.player.cash).toBe(s.player.cash + r.salary + r.dividends - r.livingCost - r.interest)
  })

  test('ノヴァリアでは事務職・営業の年収が0.9倍、エンジニアが1.2倍（年収×国家倍率→切り捨て）', () => {
    // Arrange: find a Novaria game and fix the skills
    const seed = seeds.find((x) => createGame(x).world.nationId === 'novaria')!
    const s = structuredClone(createGame(seed))
    s.player.skills = { finance: 2, tech: 5, social: 3 }
    // Assert against rules §5 formulas computed independently
    expect(annualSalary(s, 'clerk')).toBe(Math.floor((250 + 10 * 5) * 0.9))
    expect(annualSalary(s, 'sales')).toBe(Math.floor((180 + 45 * 3) * 0.9))
    expect(annualSalary(s, 'engineer')).toBe(Math.floor((200 + 40 * 5) * 1.2))
    expect(annualSalary(s, 'analyst')).toBe(200 + 40 * 2)
    // Act: salary for one turn as a clerk
    const next = act(s, { type: 'ADVANCE_TIME' })
    expect(next.lastReport!.salary).toBe(Math.floor((250 + 10 * 5) * 0.9) * 3)
  })

  test('配当は価格更新前の株価 × 保有数 × 配当利回りを切り捨てで受け取る', () => {
    // Arrange: hold 7 energy (6%) and 3 tech (1%) shares at price 100
    const s = structuredClone(createGame('dividend'))
    s.player.holdings.energy = 7
    s.player.holdings.tech = 3
    // Act
    const next = act(s, { type: 'ADVANCE_TIME' })
    // Assert: floor(7*100*0.06)=42, floor(3*100*0.01)=3
    expect(next.lastReport!.dividends).toBe(45)
  })

  test('65歳以上は給与の代わりに年金を受け取り、転職できない', () => {
    let s = createGame('retire')
    while (s.age < 65) s = act(s, { type: 'ADVANCE_TIME' })
    expect(errorCode(s, { type: 'CHANGE_JOB', jobId: 'engineer' })).toBe('RETIRED')
    const next = act(s, { type: 'ADVANCE_TIME' })
    expect(next.lastReport!.salary).toBe(0)
    expect(next.lastReport!.pension).toBe(90 * 3)
  })

  test('マイナス残高には10%の利息がつく', () => {
    const s = structuredClone(createGame('debt'))
    s.player.cash = -10000
    const next = act(s, { type: 'ADVANCE_TIME' })
    const r = next.lastReport!
    const afterCosts = -10000 + r.salary + r.dividends - r.livingCost
    expect(r.interest).toBe(Math.floor(-afterCosts * 0.1))
  })
})

describe('不変条件（rules §13）', () => {
  test('株価は常に1以上の整数、現金・保有数は整数', () => {
    for (const seed of seeds) {
      let s = createGame(seed)
      while (!s.finished) {
        s = act(activeStrategy(s), { type: 'ADVANCE_TIME' })
        for (const id of INDUSTRY_IDS) {
          expect(Number.isInteger(s.world.prices[id])).toBe(true)
          expect(s.world.prices[id]).toBeGreaterThanOrEqual(1)
          expect(Number.isInteger(s.player.holdings[id])).toBe(true)
          expect(s.player.holdings[id]).toBeGreaterThanOrEqual(0)
        }
        expect(Number.isInteger(s.player.cash)).toBe(true)
        expect(Number.isFinite(netWorth(s))).toBe(true)
        const r = s.lastReport!
        for (const v of [r.salary, r.pension, r.dividends, r.livingCost, r.interest, r.holdingsPnl]) {
          expect(Number.isInteger(v)).toBe(true)
        }
      }
    }
  })

  test('同一シード・同一行動列なら同一の最終状態', () => {
    const a = playToEnd(createGame('same'), activeStrategy)
    const b = playToEnd(createGame('same'), activeStrategy)
    expect(a).toEqual(b)
  })

  test('個人の行動の有無で世界（イベント・続報・株価・景気）の系列が毎ターン変わらない', () => {
    for (const seed of seeds.slice(0, 15)) {
      const passive = worldTrace(createGame(seed))
      const active = worldTrace(createGame(seed), activeStrategy)
      expect(active).toEqual(passive)
    }
  })

  test('進行中のイベントは最大2件', () => {
    for (const seed of seeds) {
      let s = createGame(seed)
      while (!s.finished) {
        s = act(s, { type: 'ADVANCE_TIME' })
        expect(s.world.activeEvents.length).toBeLessThanOrEqual(2)
      }
    }
  })

  test('前兆はリード後に結果として「◯年前の前兆」と紐付けて報じられる', () => {
    const s = createGame('lead')
    const omen = s.world.activeEvents[0]
    let next = s
    for (let i = 0; i < omen.leadRemaining; i++) next = act(next, { type: 'ADVANCE_TIME' })
    const result = next.news.find((n) => n.kind === 'result' && n.eventId === omen.eventId)
    expect(result).toBeDefined()
    expect(result!.yearsAgo).toBe(omen.leadRemaining * 3)
  })
})

describe('乱数ストリームの分離（rules §10, §13）', () => {
  test('世界シードを固定し個人シードだけ変えると、国家・景気・イベント・株価の系列は変わらない', () => {
    const base = playToEnd(createGame('world-1', 'me-0'))
    const origins = new Set<string>()
    for (let i = 1; i <= 12; i++) {
      const other = playToEnd(createGame('world-1', `me-${i}`))
      origins.add(other.player.originId)
      expect(other.world.nationId).toBe(base.world.nationId)
      expect(other.world.omenHistory).toEqual(base.world.omenHistory)
      expect(other.history.map((h) => h.economy)).toEqual(base.history.map((h) => h.economy))
      expect(other.world.prices).toEqual(base.world.prices)
      expect(other.eventRecords.map((r) => r.outcomeText)).toEqual(base.eventRecords.map((r) => r.outcomeText))
      expect(worldTrace(createGame('world-1', `me-${i}`))).toEqual(worldTrace(createGame('world-1', 'me-0')))
    }
    // Birth comes from the personal stream, so it varies across personal seeds
    expect(origins.size).toBeGreaterThan(1)
  })
})

describe('予測の答え合わせ（rules §12.2）', () => {
  test('波は補正±15%以上の業種で、解決直前の保有数が記録される', () => {
    for (const seed of seeds) {
      let s = createGame(seed)
      // Arrange: hold a distinct number of shares in each industry
      s = structuredClone(s)
      s.player.holdings = { tech: 1, energy: 2, construction: 3, consumer: 4 }
      while (!s.finished) s = act(s, { type: 'ADVANCE_TIME' })
      for (const r of s.eventRecords) {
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
    // rate_hike: construction -20% is a wave, tech -10% / consumer -5% are not
    const hike = all.find((r) => r.eventId === 'rate_hike' && r.outcomeText === '利上げを実施')
    expect(hike?.waves.map((w) => w.industryId)).toEqual(['construction'])
  })
})

describe('続報の手掛かり（rules §10）', () => {
  test('続報はリード2のイベントだけに出て、文面はいずれかの結果の手掛かり', () => {
    for (const seed of seeds) {
      let s = createGame(seed)
      while (!s.finished) {
        s = act(s, { type: 'ADVANCE_TIME' })
        for (const n of s.news.filter((x) => x.kind === 'followup')) {
          const def = EVENTS[n.eventId!]
          expect(def.lead).toBe(2)
          expect(def.outcomes.map((o) => o.clue)).toContain(n.text)
        }
      }
    }
  })

  test('公開前の結果は、画面に出すデータ（ニュース・結果待ちの前兆）に含まれない', () => {
    for (const seed of seeds) {
      let s = createGame(seed)
      while (!s.finished) {
        // Everything the UI shows about pending events comes from news and pendingEvents()
        const visible = JSON.stringify([s.news, pendingEvents(s)])
        for (const a of s.world.activeEvents) {
          for (const o of EVENTS[a.eventId].outcomes) expect(visible).not.toContain(o.text)
          for (const p of pendingEvents(s)) expect(Object.keys(p)).not.toContain('outcomeIndex')
        }
        // Before any follow-up, no clue is shown
        for (const p of pendingEvents(s)) {
          const active = s.world.activeEvents.find((a) => a.eventId === p.eventId)!
          if (active.clueIndex === null) expect(p.clue).toBeNull()
        }
        s = act(s, { type: 'ADVANCE_TIME' })
      }
    }
  })

  test('結果待ちの前兆には、最後に表示した続報と同じ文面の手掛かりが出る', () => {
    let checked = 0
    for (const seed of seeds) {
      let s = createGame(seed)
      while (!s.finished) {
        s = act(s, { type: 'ADVANCE_TIME' })
        for (const n of s.news.filter((x) => x.kind === 'followup')) {
          expect(pendingEvents(s).find((p) => p.eventId === n.eventId)?.clue).toBe(n.text)
          checked++
        }
      }
    }
    expect(checked).toBeGreaterThan(20)
  })

  test('全イベントの結果確率の合計は1で、12種すべてが実際に出現する', () => {
    for (const def of Object.values(EVENTS)) {
      expect(def.outcomes.reduce((t, o) => t + o.probability, 0)).toBeCloseTo(1, 10)
    }
    const seen = new Set<string>()
    for (let i = 0; i < 300; i++) for (const h of playToEnd(createGame(`all-${i}`)).world.omenHistory) seen.add(h.eventId)
    expect(seen.size).toBe(Object.keys(EVENTS).length)
    expect(seen.size).toBe(12)
  })

  test('続報の手掛かりは約75%の確率で実際の結果を指す', () => {
    let hits = 0
    let total = 0
    for (let i = 0; i < 400; i++) {
      let s = createGame(`clue-${i}`)
      while (!s.finished) {
        const clues = new Map(s.world.activeEvents.filter((a) => a.leadRemaining === 1 && a.clueIndex !== null).map((a) => [a.eventId, a.clueIndex!]))
        s = act(s, { type: 'ADVANCE_TIME' })
        for (const r of s.eventRecords.filter((x) => x.resolvedAge === s.age && clues.has(x.eventId))) {
          const outs = EVENTS[r.eventId].outcomes
          total++
          if (outs[clues.get(r.eventId)!].text === r.outcomeText) hits++
        }
      }
    }
    expect(total).toBeGreaterThan(500)
    expect(hits / total).toBeGreaterThan(0.7)
    expect(hits / total).toBeLessThan(0.8)
  })

  test('結果の出現率は表の確率どおり（手掛かりの導入で偏らない）', () => {
    let crisis = 0
    let n = 0
    for (let i = 0; i < 600; i++) {
      for (const r of playToEnd(createGame(`dist-${i}`)).eventRecords) {
        if (r.eventId !== 'housing_heat') continue
        n++
        if (r.outcomeText === 'バブル崩壊') crisis++
      }
    }
    expect(n).toBeGreaterThan(300)
    expect(Math.abs(crisis / n - 0.6)).toBeLessThan(0.07)
  })
})

describe('前兆のタイミング（rules §8, §10）', () => {
  test('結末の「◯年前」は前兆を見た年齢から数え、リード1なら3年・リード2なら6年', () => {
    for (const seed of seeds) {
      let s = createGame(seed)
      while (!s.finished) {
        const leads = new Map(s.world.activeEvents.map((a) => [a.eventId, a.leadRemaining]))
        s = act(s, { type: 'ADVANCE_TIME' })
        for (const n of s.news.filter((x) => x.kind === 'result')) {
          // Every result was visible for exactly `lead` turns, so yearsAgo = lead * 3
          const omenAge = s.age - n.yearsAgo!
          expect(s.history.some((h) => h.age === omenAge)).toBe(true)
          expect(leads.get(n.eventId!)).toBe(1)
          expect([3, 6]).toContain(n.yearsAgo)
        }
      }
    }
  })

  test('時間進行中に出た前兆の年齢は、進行後の年齢（プレイヤーが見た年齢）になる', () => {
    for (const seed of seeds) {
      let s = createGame(seed)
      while (!s.finished) {
        s = act(s, { type: 'ADVANCE_TIME' })
        for (const omen of s.news.filter((n) => n.kind === 'omen')) {
          const active = s.world.activeEvents.find((a) => a.eventId === omen.eventId)!
          expect(active.omenAge).toBe(s.age)
        }
      }
    }
  })

  test('同じイベントの前兆は、前回の前兆から9年以内には再び出ない', () => {
    for (const seed of seeds) {
      const s = playToEnd(createGame(seed))
      const lastSeen = new Map<string, number>()
      for (const h of s.world.omenHistory) {
        const prev = lastSeen.get(h.eventId)
        if (prev !== undefined) expect(h.age - prev).toBeGreaterThan(9)
        lastSeen.set(h.eventId, h.age)
      }
    }
  })

  test('80歳に達する最終ターンでは新しい前兆を抽選しない', () => {
    for (const seed of seeds) {
      let s = createGame(seed)
      while (s.age < 77) s = act(s, { type: 'ADVANCE_TIME' })
      const last = act(s, { type: 'ADVANCE_TIME' })
      expect(last.finished).toBe(true)
      expect(last.news.filter((n) => n.kind === 'omen')).toHaveLength(0)
      expect(last.world.omenHistory).toHaveLength(s.world.omenHistory.length)
    }
  })
})

describe('行動の拒否（rules §11）', () => {
  const s = createGame('reject')

  test('株の売買', () => {
    expect(errorCode(s, { type: 'BUY_STOCK', industryId: 'gold', quantity: 1 })).toBe('UNKNOWN_INDUSTRY')
    expect(errorCode(s, { type: 'BUY_STOCK', industryId: 'tech', quantity: 0 })).toBe('INVALID_QUANTITY')
    expect(errorCode(s, { type: 'BUY_STOCK', industryId: 'tech', quantity: 1.5 })).toBe('INVALID_QUANTITY')
    expect(errorCode(s, { type: 'BUY_STOCK', industryId: 'tech', quantity: 1_000_000 })).toBe('INSUFFICIENT_CASH')
    expect(errorCode(s, { type: 'SELL_STOCK', industryId: 'tech', quantity: 1 })).toBe('INSUFFICIENT_HOLDINGS')
  })

  test('売買は即時約定し、往復しても現金は変わらない', () => {
    const start = structuredClone(s)
    start.player.cash = 1000
    const bought = act(start, { type: 'BUY_STOCK', industryId: 'consumer', quantity: 3 })
    expect(bought.player.cash).toBe(1000 - 3 * start.world.prices.consumer)
    const sold = act(bought, { type: 'SELL_STOCK', industryId: 'consumer', quantity: 3 })
    expect(sold.player.cash).toBe(1000)
    expect(sold.player.holdings.consumer).toBe(0)
  })

  test('学習費は今の能力 × 100 で、上がるほど高くなる', () => {
    const rich = structuredClone(s)
    rich.player.cash = 10000
    rich.player.skills = { finance: 1, tech: 3, social: 7 }
    expect(act(rich, { type: 'TRAIN_SKILL', skillId: 'finance' }).player.cash).toBe(10000 - 100)
    expect(act(rich, { type: 'TRAIN_SKILL', skillId: 'tech' }).player.cash).toBe(10000 - 300)
    expect(act(rich, { type: 'TRAIN_SKILL', skillId: 'social' }).player.cash).toBe(10000 - 700)
  })

  test('学習は1ターン1回・費用は即時・効果は時間進行時', () => {
    const rich = structuredClone(s)
    rich.player.cash = 1000
    const trained = act(rich, { type: 'TRAIN_SKILL', skillId: 'tech' })
    expect(trained.player.cash).toBe(1000 - 100 * rich.player.skills.tech)
    expect(trained.player.skills.tech).toBe(rich.player.skills.tech)
    expect(errorCode(trained, { type: 'TRAIN_SKILL', skillId: 'social' })).toBe('ALREADY_TRAINED')
    const next = act(trained, { type: 'ADVANCE_TIME' })
    expect(next.player.skills.tech).toBe(rich.player.skills.tech + 1)
    expect(applyAction(next, { type: 'TRAIN_SKILL', skillId: 'social' }).ok).toBe(true)
  })

  test('学習は現金不足・上限・存在しない能力で拒否', () => {
    const poor = structuredClone(s)
    poor.player.skills.tech = 3
    poor.player.cash = 299
    expect(errorCode(poor, { type: 'TRAIN_SKILL', skillId: 'tech' })).toBe('INSUFFICIENT_CASH')
    const maxed = structuredClone(s)
    maxed.player.cash = 1000
    maxed.player.skills.tech = 10
    expect(errorCode(maxed, { type: 'TRAIN_SKILL', skillId: 'tech' })).toBe('SKILL_MAXED')
    expect(errorCode(s, { type: 'TRAIN_SKILL', skillId: 'luck' })).toBe('UNKNOWN_SKILL')
  })

  test('転職は条件未達・1ターン2回目で拒否', () => {
    const weak = structuredClone(s)
    weak.player.skills = { finance: 1, tech: 3, social: 3 }
    expect(errorCode(weak, { type: 'CHANGE_JOB', jobId: 'engineer' })).toBe('JOB_REQUIREMENT_NOT_MET')
    const strong = structuredClone(s)
    strong.player.skills = { finance: 4, tech: 4, social: 1 }
    const changed = act(strong, { type: 'CHANGE_JOB', jobId: 'engineer' })
    expect(changed.player.jobId).toBe('engineer')
    expect(errorCode(changed, { type: 'CHANGE_JOB', jobId: 'analyst' })).toBe('ALREADY_CHANGED_JOB')
    expect(errorCode(s, { type: 'CHANGE_JOB', jobId: 'pilot' })).toBe('UNKNOWN_JOB')
    expect(Object.keys(JOBS)).toContain('engineer')
  })

  test('拒否された行動は状態を変えない', () => {
    const before = structuredClone(s)
    applyAction(s, { type: 'BUY_STOCK', industryId: 'tech', quantity: 1_000_000 })
    expect(s).toEqual(before)
  })
})
