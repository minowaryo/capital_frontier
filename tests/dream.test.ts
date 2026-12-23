import { describe, expect, test } from 'vitest'
import { DREAM_DEADLINES, DREAM_IDS, DREAMS, ORIGIN_DREAM } from '../src/data/dreams.ts'
import { CHILD_AGE_MAX, CHILD_AGE_MIN, CHILDREN_MAX } from '../src/data/family.ts'
import { WISH_CHILD_COST } from '../src/data/lifeActions.ts'
import { applyAction, createGame, dreamGates, lifeEventDecision, netWorth, repairCost, tilePrice } from '../src/engine/game.ts'
import type { Action, DreamId, GameState } from '../src/engine/types.ts'

// rules §22: the life's dream, chosen at 20, with three gates due by 41, 59 and 80.

function act(state: GameState, action: Action): GameState {
  const result = applyAction(state, action)
  if (!result.ok) throw new Error(`${action.type} rejected: ${result.error.code}`)
  return result.state
}

const advance = (s: GameState) => act(s, { type: 'ADVANCE_TIME' })

/** A life with the given dream, money to spare and no pending choice. */
function life(dream: DreamId, patch: (s: GameState) => void = () => {}): GameState {
  const s = structuredClone(createGame('dream-a', 'dream-a'))
  s.player.dream = { id: dream, offered: [dream], gateAges: [], missedAge: null }
  s.player.cash = 50000
  s.player.decision = null
  patch(s)
  return s
}

/** Opens a shop on a shopping-street tile given to the player (rules §16.5.1). */
function openShop(s: GameState, tileId: number, shopId = 'diner'): GameState {
  const x = structuredClone(s)
  x.player.tiles.push({ tileId, boughtAge: x.age, price: tilePrice(x, tileId), damage: 0, use: 'none' })
  return act(x, { type: 'TOWN_ACTION', tileId, op: 'shop', shopId })
}

/** Advances past pending choices, always taking the last (cautious) option. */
function advancePassively(s: GameState): GameState {
  let x = s
  for (let i = 0; i < 3 && x.player.decision; i++) {
    const d = x.player.decision
    const optionId =
      d.kind === 'event' ? [...d.options].reverse().find((o) => o.available)!.id : d.kind === 'offer' ? 'decline' : 'reemploy'
    x = act(x, { type: 'RESOLVE_DECISION', optionId })
  }
  return advance(x)
}

describe('夢（rules §22）', () => {
  test('20 歳で夢の候補が 3 つ出る。重複がなく、生まれの夢を含み、同じシードなら同じ', () => {
    for (const seed of ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h']) {
      const g = createGame(seed)
      const offered = g.player.dream.offered
      expect(offered).toHaveLength(3)
      expect(new Set(offered).size).toBe(3)
      for (const id of offered) expect(DREAM_IDS).toContain(id)
      expect(offered).toContain(ORIGIN_DREAM[g.player.originId])
      expect(createGame(seed).player.dream.offered).toEqual(offered)
    }
  })

  test('選んだ夢が候補にあればそれ、なければ候補の先頭になる', () => {
    const g = createGame('pick')
    const [first, second] = g.player.dream.offered
    expect(g.player.dream.id).toBe(first)
    expect(createGame('pick', 'pick', { dream: second }).player.dream.id).toBe(second)
    const outside = DREAM_IDS.find((id) => !g.player.dream.offered.includes(id))!
    expect(createGame('pick', 'pick', { dream: outside }).player.dream.id).toBe(first)
  })

  test('どの夢を選んでも、世界・生まれ・能力・乱数は変わらない', () => {
    const g = createGame('same')
    const strip = (x: GameState) => ({ ...x, player: { ...x.player, dream: null } })
    for (const id of g.player.dream.offered) {
      expect(strip(createGame('same', 'same', { dream: id }))).toEqual(strip(g))
    }
  })

  test('関門を越えると、越えた年齢が残り、人生の記録に出る', () => {
    const s = openShop(life('shopkeeper'), 26)
    expect(s.player.dream.gateAges).toEqual([20])
    expect(s.lifeLog.at(-1)?.text).toContain(DREAMS.shopkeeper.gates[0].text)
  })

  test('関門は順番に越える。先の関門の条件だけ満たしても進まない', () => {
    const s = life('family', (x) => {
      x.player.grandchildren = 1
    })
    const next = advancePassively(s)
    expect(next.player.dream.gateAges).toEqual([])
  })

  test('期限の年齢を過ぎても関門に届かなければ、夢はそこで止まり、その後は進まない', () => {
    const s = life('landlord', (x) => {
      x.age = DREAM_DEADLINES[0]
    })
    const missed = advancePassively(s)
    expect(missed.age).toBe(DREAM_DEADLINES[0] + 3)
    expect(missed.player.dream.missedAge).toBe(DREAM_DEADLINES[0] + 3)
    // Four tiles (the gate's need) after the deadline no longer count (Codex T-02).
    const late = structuredClone(missed)
    for (const tileId of [1, 2, 3, 4]) late.player.tiles.push({ tileId, boughtAge: late.age, price: 100, damage: 0, use: 'none' })
    expect(advancePassively(late).player.dream.gateAges).toEqual([])
  })

  test('期限の年齢ちょうどの行動は間に合う', () => {
    const s = openShop(
      life('shopkeeper', (x) => {
        x.age = DREAM_DEADLINES[0]
      }),
      26,
    )
    expect(s.player.dream.gateAges).toEqual([DREAM_DEADLINES[0]])
    expect(advancePassively(s).player.dream.missedAge).toBeNull()
  })

  // Codex D-01: a gate first met at the advance past its deadline must not pass (the check ran before the deadline).
  test('期限を過ぎた時間進行で初めて条件を満たしても、関門は越えず、夢はそこで止まる', () => {
    const lateTiles = life('landlord', (x) => {
      x.age = DREAM_DEADLINES[0]
      for (const tileId of [1, 2, 3, 4]) x.player.tiles.push({ tileId, boughtAge: 20, price: 100, damage: 0, use: 'none' })
    })
    const missed = advancePassively(lateTiles)
    expect(missed.player.dream.gateAges).toEqual([])
    expect(missed.player.dream.missedAge).toBe(DREAM_DEADLINES[0] + 3)

    const lateChildren = (age: number) =>
      life('family', (x) => {
        x.age = age
        x.player.dream.gateAges = [30]
        x.player.children = [0, 1].map((nameIndex) => ({ nameIndex, bornAge: 30, path: null, shopTileId: null }))
      })
    // Met at the advance into 59: in time. Met only at the advance into 62: too late.
    expect(advancePassively(lateChildren(DREAM_DEADLINES[1] - 3)).player.dream.gateAges).toEqual([30, DREAM_DEADLINES[1]])
    const late = advancePassively(lateChildren(DREAM_DEADLINES[1]))
    expect(late.player.dream.gateAges).toEqual([30])
    expect(late.player.dream.missedAge).toBe(DREAM_DEADLINES[1] + 3)
  })

  test('80 歳の時間進行で最後の条件を満たせば、夢はかなう', () => {
    const s = life('family', (x) => {
      x.age = 77
      x.player.dream.gateAges = [30, 50]
      x.player.grandchildren = 1
    })
    const end = advancePassively(s)
    expect(end.finished).toBe(true)
    expect(end.player.dream.gateAges).toEqual([30, 50, 80])
    expect(end.player.dream.missedAge).toBeNull()
  })

  // Codex D-02: the advance's check comes after the portfolio's trades, so their fees count.
  test('時間進行の関門は、運用方針の売買の後の純資産で判定する', () => {
    const start = (cash: number) => {
      const s = life('freedom', (x) => (x.player.cash = cash))
      return act(s, { type: 'SET_PORTFOLIO', weights: { tech: 30, energy: 20, construction: 20, consumer: 20, cash: 10 } })
    }
    const goal = 3000
    const worthAfter = (cash: number) => advancePassively(start(cash)).lastReport!.netWorthAfter
    // The cash at which the reported net worth first reaches the goal, then the cash around it.
    let lo = 2000
    let hi = goal
    while (hi - lo > 1) {
      const mid = Math.floor((lo + hi) / 2)
      if (worthAfter(mid) >= goal) hi = mid
      else lo = mid
    }
    let passedBelow = 0
    let passed = 0
    for (let cash = hi - 30; cash <= hi + 10; cash++) {
      const s = advancePassively(start(cash))
      const ok = s.player.dream.gateAges.length > 0
      if (ok) passed++
      if (ok && s.lastReport!.netWorthAfter < goal) passedBelow++
    }
    expect(passed).toBeGreaterThan(0)
    expect(passedBelow).toBe(0)
  })

  // Codex D-03: the 3-year report keeps the gates of its own advance, not those passed by later actions.
  test('3 年の報告は、その時間進行で越えた関門だけを持ち、後の行動で越えた関門は入らない', () => {
    const s = advancePassively(life('freedom', (x) => (x.player.cash = 50000)))
    expect(s.lastReport!.dream.passed).toEqual([0, 1]) // 3,000 and 8,000 both met at once
    const advanced = advancePassively(life('shopkeeper'))
    advanced.player.decision = null
    const after = openShop(advanced, 26)
    expect(after.player.dream.gateAges).toEqual([23])
    expect(after.lastReport!.dream.passed).toEqual([])
    const missed = advancePassively(life('landlord', (x) => (x.age = DREAM_DEADLINES[0])))
    expect(missed.lastReport!.dream.missed).toBe(true)
  })

  test('3 つの関門を越えると夢がかない、人生の記録に残る', () => {
    let s = openShop(life('shopkeeper'), 26)
    s.player.shops[0].reputation = 2 // the diner's top
    s = openShop(openShop(s, 32), 14, 'grocery')
    expect(s.player.dream.gateAges).toEqual([20, 20, 20])
    expect(s.lifeLog.some((l) => l.text.includes('夢') && l.text.includes('かなえた'))).toBe(true)
  })

  test('相場の夢の 2 つ目の関門は読みを問う：全部の業種を持てば上げの波は当たるが、下げをかわせず越えない', () => {
    const withWaves = (held: number[]) =>
      life('investor', (x) => {
        // Gate 1 (a rise caught) already passed; gate 2 asks 6 of 10 waves read, from 5 waves on.
        x.player.dream.gateAges = [20]
        const mods = [40, -40, 30, -30, -40]
        x.eventRecords = [
          { waves: mods.map((modifier, i) => ({ industryId: 'tech', modifier, held: held[i] })) } as unknown as GameState['eventRecords'][number],
        ]
      })
    // Holding through every wave: 2 rises caught, 3 falls hit = 2/5.
    expect(advancePassively(withWaves([5, 5, 5, 5, 5])).player.dream.gateAges).toEqual([20])
    // Out before each fall: all 5 read.
    expect(advancePassively(withWaves([5, 0, 5, 0, 0])).player.dream.gateAges.length).toBeGreaterThanOrEqual(2)
  })

  test('80 歳で最後の関門が残っていれば、夢は 80 歳で止まる', () => {
    const s = life('landlord', (x) => {
      x.age = 77
      x.player.dream.gateAges = [30, 50]
    })
    const end = advancePassively(s)
    expect(end.finished).toBe(true)
    expect(end.player.dream.missedAge).toBe(80)
  })

  test('関門の一覧は、越えた・今の関門・止まった・まだ先、を期限つきで返す', () => {
    const s = life('career', (x) => {
      x.age = 44
      x.player.dream.gateAges = [32]
    })
    expect(dreamGates(s).map((g) => [g.state, g.deadline])).toEqual([
      ['passed', 41],
      ['current', 59],
      ['ahead', 80],
    ])
    s.player.dream.missedAge = 62
    expect(dreamGates(s).map((g) => g.state)).toEqual(['passed', 'missed', 'ahead'])
  })
})

// Codex R-01: every town action that can raise net worth is judged at once (rules §22.2).
describe('町の行動の後の夢の判定（Codex R-01）', () => {
  const GOAL = (DREAMS.freedom.gates[0].need as { amount: number }).amount
  /** 41 (the first deadline), dream freedom, cash set so net worth is `below` short of the gate. */
  const atDeadline = (patch: (x: GameState) => void, below: number) =>
    life('freedom', (x) => {
      x.age = DREAM_DEADLINES[0]
      x.player.cash = 0
      patch(x)
      x.player.cash = GOAL - below - (netWorth(x) - x.player.cash)
    })

  test('一括修理で純資産が関門に届けば、その場で越える（1 マスずつの修理と同じ）', () => {
    const s = atDeadline((x) => {
      x.player.tiles.push({ tileId: 26, boughtAge: 20, price: tilePrice(x, 26), damage: 50, use: 'none' })
    }, 1)
    expect(netWorth(s)).toBe(GOAL - 1)
    s.player.cash += repairCost(s, s.player.tiles[0])
    const one = act(s, { type: 'TOWN_ACTION', tileId: 26, op: 'repair' })
    const all = act(s, { type: 'TOWN_ACTION', tileId: 26, op: 'repair_all' })
    expect(netWorth(all)).toBeGreaterThanOrEqual(GOAL)
    expect(one.player.dream.gateAges).toEqual([DREAM_DEADLINES[0]])
    expect(all.player.dream.gateAges).toEqual([DREAM_DEADLINES[0]])
    expect(all.dreamRival.first[0]).toBe('me')
  })

  test('買収の話を受けて純資産が関門に届けば、その場で越える', () => {
    const s = atDeadline((x) => {
      x.player.tiles.push({ tileId: 26, boughtAge: 20, price: tilePrice(x, 26), damage: 0, use: 'none' })
      x.world.town.offer = { tileId: 26, price: tilePrice(x, 26) + 500 }
    }, 100)
    const r = act(s, { type: 'TOWN_ACTION', tileId: 26, op: 'accept_offer' })
    expect(netWorth(r)).toBeGreaterThanOrEqual(GOAL)
    expect(r.player.dream.gateAges).toEqual([DREAM_DEADLINES[0]])
  })
})

// Codex R-04: the name is settled when the event is drawn, so the news, the dialog and the birth agree.
describe('子どもの出来事の名前（Codex R-04）', () => {
  test('出来事が出た時点で、いる子どもと重ならない名前に決まり、生まれる子もその名前', () => {
    const s = life('family', (x) => {
      x.age = 32
      x.player.partner = { status: 'living', since: 20, income: 200, personId: 'sou', type: 'local' }
      x.player.children = [{ nameIndex: 0, bornAge: 25, path: null, shopTileId: null }]
    })
    // Roll 0 would name the child ミナ (index 0), already taken: the next free name, ハル (1)
    expect(lifeEventDecision(s, 'child', 0).amount).toBe(1)
    for (let k = 0; k < 40; k++) expect(lifeEventDecision(s, 'child', k / 40).amount).not.toBe(0)
    const decision = lifeEventDecision(s, 'child', 0)
    s.player.decision = decision
    s.player.lifeEvents.push({ eventId: 'child', age: 32, optionId: null, links: [], origins: {} })
    const r = act(s, { type: 'RESOLVE_DECISION', optionId: 'welcome' })
    expect(r.player.children.map((c) => c.nameIndex)).toEqual([0, decision.amount])
  })
})

// rules §22.5: 「子どもを望む」 gives the family dream a move of the player's own (backlog A2).
describe('子どもを望む（rules §22.5）', () => {
  const together = (age: number, children = 0) =>
    life('family', (x) => {
      x.age = age
      x.player.partner = { status: 'living', since: 20, income: 200, personId: 'sou', type: 'local' }
      x.player.children = Array.from({ length: children }, (_, i) => ({ nameIndex: i, bornAge: 25, path: null, shopTileId: null }))
    })

  test('一緒に暮らしていれば子どもを迎え、費用を払い、記録に残る', () => {
    const s = together(29)
    const r = act(s, { type: 'LIFE_ACTION', actionId: 'wish_child' })
    expect(r.player.children).toHaveLength(1)
    expect(r.player.children[0].bornAge).toBe(29)
    expect(r.player.cash).toBe(s.player.cash - WISH_CHILD_COST)
    expect(r.lifeLog.some((l) => l.age === 29 && l.text.endsWith('が生まれた'))).toBe(true)
  })

  // Codex D-04: the small event's name roll skips names already taken.
  test('小さな出来事で生まれる子どもの名前も、いる子どもと重ならない', () => {
    const s = together(32, 1)
    s.player.decision = {
      kind: 'event',
      jobId: s.player.jobId,
      eventId: 'child',
      amount: 0,
      options: [
        { id: 'welcome', available: true },
        { id: 'not_now', available: true },
      ],
    }
    s.player.lifeEvents.push({ eventId: 'child', age: 32, optionId: null, links: [], origins: {} })
    const r = act(s, { type: 'RESOLVE_DECISION', optionId: 'welcome' })
    expect(r.player.children.map((c) => c.nameIndex)).toEqual([0, 1])
  })

  test('名前は、いる子どもと重ならない', () => {
    const r = act(together(29, 1), { type: 'LIFE_ACTION', actionId: 'wish_child' })
    expect(new Set(r.player.children.map((c) => c.nameIndex)).size).toBe(2)
  })

  test('にぎやかな家族の夢の 2 つ目の関門（子ども 2 人）を、その場で越えられる', () => {
    const s = together(29, 1)
    s.player.dream.gateAges = [23]
    const r = act(s, { type: 'LIFE_ACTION', actionId: 'wish_child' })
    expect(r.player.dream.gateAges).toEqual([23, 29])
  })

  test('一緒に暮らしていない・年齢の外・子どもが上限・現金不足・同じターン 2 回目は拒否され、状態は変わらない', () => {
    const cases: GameState[] = [
      life('family', (x) => (x.age = 29)),
      together(CHILD_AGE_MIN - 2),
      together(CHILD_AGE_MAX + 1),
      together(29, CHILDREN_MAX),
      (() => {
        const x = together(29)
        x.player.cash = WISH_CHILD_COST - 1
        return x
      })(),
      act(together(29), { type: 'LIFE_ACTION', actionId: 'wish_child' }),
    ]
    for (const s of cases) {
      const r = applyAction(s, { type: 'LIFE_ACTION', actionId: 'wish_child' })
      expect(r.ok).toBe(false)
    }
  })
})
