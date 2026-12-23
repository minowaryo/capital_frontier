import { describe, expect, test } from 'vitest'
import { DREAM_DEADLINES, DREAMS } from '../src/data/dreams.ts'
import { DREAM_RIVAL_NAME, RIVAL_GATE_AGES, RIVAL_SETBACK_YEARS } from '../src/data/rival.ts'
import { applyAction, createGame, rivalNear, rivalScore, tilePrice } from '../src/engine/game.ts'
import type { Action, DreamId, GameState } from '../src/engine/types.ts'

// rules §23: マコト, born the same year, chases the same dream; each gate is a race.

function act(state: GameState, action: Action): GameState {
  const result = applyAction(state, action)
  if (!result.ok) throw new Error(`${action.type} rejected: ${result.error.code}`)
  return result.state
}

/** Advances past pending choices, always taking the last (cautious) option. */
function advance(s: GameState): GameState {
  let x = s
  for (let i = 0; i < 3 && x.player.decision; i++) {
    const d = x.player.decision
    const optionId =
      d.kind === 'event' ? [...d.options].reverse().find((o) => o.available)!.id : d.kind === 'offer' ? 'decline' : 'reemploy'
    x = act(x, { type: 'RESOLVE_DECISION', optionId })
  }
  return act(x, { type: 'ADVANCE_TIME' })
}

/** A life with the given dream and the rival's plan set by hand. */
function life(dream: DreamId, plan: (number | null)[], patch: (s: GameState) => void = () => {}): GameState {
  const s = structuredClone(createGame('rival-a', 'rival-a'))
  s.player.dream = { id: dream, offered: [dream], gateAges: [], missedAge: null }
  s.dreamRival = { plan: [...plan], gateAges: [], missedAge: null, first: [null, null, null] }
  s.player.decision = null
  patch(s)
  return s
}

/** Opens a shop on a shopping-street tile given to the player (rules §16.5.1). */
function openShop(s: GameState, tileId = 26): GameState {
  const x = structuredClone(s)
  x.player.cash = Math.max(x.player.cash, 50000)
  x.player.tiles.push({ tileId, boughtAge: x.age, price: tilePrice(x, tileId), damage: 0, use: 'none' })
  return act(x, { type: 'TOWN_ACTION', tileId, op: 'shop', shopId: 'diner' })
}

const linesAt = (s: GameState, age: number) => s.lifeLog.filter((l) => l.age === age).map((l) => l.text)

describe('同じ年のライバル マコト（rules §23）', () => {
  test('マコトの予定は表の年齢から選ばれ、止まった関門から先は予定がない。同じシードなら同じ', () => {
    let stopped = 0
    let reachedAll = 0
    for (let i = 0; i < 60; i++) {
      const seed = `plan-${i}`
      const { plan, gateAges, missedAge, first } = createGame(seed).dreamRival
      expect(plan).toHaveLength(3)
      expect(gateAges).toEqual([])
      expect(missedAge).toBeNull()
      expect(first).toEqual([null, null, null])
      const stopAt = plan.indexOf(null)
      plan.forEach((age, gate) => {
        if (stopAt !== -1 && gate >= stopAt) expect(age).toBeNull()
        else expect(RIVAL_GATE_AGES[gate]).toContain(age)
      })
      if (stopAt === -1) reachedAll++
      else stopped++
      expect(createGame(seed).dreamRival).toEqual(createGame(seed).dreamRival)
    }
    // Both happen: the rival is neither sure to win nor sure to fail.
    expect(stopped).toBeGreaterThan(0)
    expect(reachedAll).toBeGreaterThan(0)
  })

  test('マコトの予定は夢と個人のシードで変わらず、マコト以外の状態はマコトの予定で変わらない', () => {
    const g = createGame('same-rival', 'p1')
    expect(createGame('same-rival', 'p2').dreamRival).toEqual(g.dreamRival)
    for (const id of g.player.dream.offered) {
      expect(createGame('same-rival', 'p1', { dream: id }).dreamRival).toEqual(g.dreamRival)
    }
    let a = structuredClone(g)
    let b = structuredClone(g)
    b.dreamRival.plan = [null, null, null]
    for (let i = 0; i < 6; i++) {
      a = advance(a)
      b = advance(b)
    }
    const strip = (x: GameState) => ({
      ...x,
      dreamRival: null,
      lifeLog: x.lifeLog.filter((l) => !l.text.includes(DREAM_RIVAL_NAME)),
      lastReport: x.lastReport && { ...x.lastReport, dream: { ...x.lastReport.dream, rival: [] } },
    })
    expect(strip(b)).toEqual(strip(a))
  })

  test('予定の年齢に着くとマコトが関門を越え、先に越えたのでマコトの勝ちになる', () => {
    const s = advance(life('shopkeeper', [23, 44, 62]))
    expect(s.dreamRival.gateAges).toEqual([23])
    expect(s.dreamRival.first[0]).toBe('rival')
    expect(linesAt(s, 23)).toContain(`${DREAM_RIVAL_NAME}が「${DREAMS.shopkeeper.gates[0].text}」に届いた`)
    expect(rivalScore(s)).toEqual({ won: 0, lost: 1 })
    expect(s.lastReport!.dream.rival).toEqual([`${DREAM_RIVAL_NAME}が「${DREAMS.shopkeeper.gates[0].text}」に届いた`])
  })

  test('マコトが次の時間進行で関門を越える予定なら、前兆が記録と rivalNear に出る', () => {
    const s = advance(life('shopkeeper', [26, 44, 62]))
    expect(rivalNear(s)).toBe(0)
    expect(linesAt(s, 23)).toContain(`${DREAM_RIVAL_NAME}が「${DREAMS.shopkeeper.gates[0].text}」に近いらしい`)
    expect(rivalNear(life('shopkeeper', [29, 44, 62]))).toBeNull()
  })

  test('前兆の出たターンに先に越えれば勝ち。マコトはその関門が 3 年遅れ、記録に出る', () => {
    const near = advance(life('shopkeeper', [26, 44, 62]))
    const s = openShop(near)
    expect(s.player.dream.gateAges).toEqual([23])
    expect(s.dreamRival.first[0]).toBe('me')
    expect(s.dreamRival.plan[0]).toBe(26 + RIVAL_SETBACK_YEARS)
    expect(linesAt(s, 23)).toContain(`先を越された${DREAM_RIVAL_NAME}は、出直すことにした`)
    expect(rivalNear(s)).toBeNull()
    const later = advance(advance(s))
    expect(later.dreamRival.gateAges).toEqual([29])
    expect(later.dreamRival.first[0]).toBe('me')
    expect(rivalScore(later)).toEqual({ won: 1, lost: 0 })
  })

  test('時間進行で同じ年齢に越えるときは、プレイヤーの判定が先で勝つ', () => {
    // Net worth 3,000 is met at the first time advance's check, the same age the rival planned.
    const s = advance(life('freedom', [23, 44, 62], (x) => (x.player.cash = 5000)))
    expect(s.player.dream.gateAges).toEqual([23])
    expect(s.dreamRival.first[0]).toBe('me')
    expect(s.dreamRival.gateAges).toEqual([])
    expect(s.dreamRival.plan[0]).toBe(26)
    // The setback is in this advance's report too (Codex R-02)
    expect(s.lastReport!.dream.rival).toContain(`先を越された${DREAM_RIVAL_NAME}は、出直すことにした`)
  })

  test('行動で先に越えたときの出直しは、前の 3 年の報告に足さない（Codex R-02・D-03）', () => {
    const near = advance(life('shopkeeper', [26, 44, 62]))
    const s = openShop(near)
    expect(s.lastReport!.dream.rival).toEqual(near.lastReport!.dream.rival)
  })

  test('出直して期限を越えた関門から先は、予定が残らず、後の関門で出直しもしない（Codex R-05）', () => {
    // Net worth 8,000 passes the first two freedom gates in one advance, at 41.
    const s = advance(life('freedom', [41, 44, 62], (x) => {
      x.age = 38
      x.player.cash = 50000
    }))
    expect(s.player.dream.gateAges).toEqual([41, 41])
    expect(s.dreamRival.plan).toEqual([null, null, null])
    expect(s.dreamRival.first).toEqual(['me', 'me', null])
    expect(linesAt(s, 41).filter((t) => t.startsWith('先を越された'))).toHaveLength(1)
  })

  test('遅れて期限を過ぎると予定がなくなり、期限を過ぎた時間進行でマコトの夢は止まる', () => {
    let s = openShop(life('shopkeeper', [DREAM_DEADLINES[0], 44, 62]))
    expect(s.dreamRival.plan[0]).toBeNull()
    while (s.age <= DREAM_DEADLINES[0]) s = advance(s)
    expect(s.dreamRival.missedAge).toBe(DREAM_DEADLINES[0] + 3)
    expect(s.dreamRival.gateAges).toEqual([])
    expect(linesAt(s, s.dreamRival.missedAge!)).toContain(
      `${DREAM_RIVAL_NAME}の夢は「${DREAMS.shopkeeper.gates[0].text}」の手前で止まった`,
    )
    // A stopped rival goes no further, and the gate stays the player's.
    s.dreamRival.plan = [null, 44, 62]
    while (s.age < 50) s = advance(s)
    expect(s.dreamRival.gateAges).toEqual([])
    expect(rivalScore(s).won).toBe(1)
  })

  // Codex T-03: the last time advance, 77 → 80, for the rival.
  const at77 = (plan3: number | null) =>
    life('landlord', [26, 44, plan3], (x) => {
      x.age = 77
      x.player.dream.gateAges = [26, 44]
      x.dreamRival.gateAges = [26, 44]
      x.dreamRival.first = ['me', 'me', null]
    })

  test('80 歳の時間進行：マコトの予定が 80 でプレイヤーが届かなければ、マコトが越えて勝つ', () => {
    const s = advance(at77(80))
    const reached = `${DREAM_RIVAL_NAME}が「${DREAMS.landlord.gates[2].text}」に届いた`
    expect(s.finished).toBe(true)
    expect(s.dreamRival.gateAges).toEqual([26, 44, 80])
    expect(s.dreamRival.first[2]).toBe('rival')
    expect(s.dreamRival.missedAge).toBeNull()
    expect(s.player.dream.missedAge).toBe(80)
    expect(s.lastReport!.dream.rival).toEqual([reached])
    expect(linesAt(s, 80)).toContain(reached)
    expect(rivalNear(s)).toBeNull()
  })

  test('80 歳の時間進行：マコトに予定がなく、どちらも届かなければ、どちらも止まり勝負なし', () => {
    const s = advance(at77(null))
    const stopped = `${DREAM_RIVAL_NAME}の夢は「${DREAMS.landlord.gates[2].text}」の手前で止まった`
    expect(s.dreamRival.missedAge).toBe(80)
    expect(s.player.dream.missedAge).toBe(80)
    expect(s.dreamRival.first[2]).toBeNull()
    expect(s.lastReport!.dream.rival).toEqual([stopped])
    expect(rivalNear(s)).toBeNull()
  })

  test('マコトが先に越えた関門は、あとでプレイヤーが越えてもマコトの勝ちのまま', () => {
    const s = openShop(advance(life('shopkeeper', [23, 44, 62])))
    expect(s.player.dream.gateAges).toEqual([23])
    expect(s.dreamRival.first[0]).toBe('rival')
    expect(s.dreamRival.plan[0]).toBe(23)
    expect(linesAt(s, 23).filter((t) => t.includes('出直す'))).toEqual([])
  })

  test('プレイヤーの夢が止まってもマコトは進み、越えた関門はみなマコトの勝ちになる', () => {
    // A landlord who never buys a tile misses the first gate; the rival keeps going to 80.
    let s = life('landlord', [26, 44, 62])
    while (!s.finished) {
      s = advance(s)
      expect(s.dreamRival.gateAges).toEqual([...s.dreamRival.gateAges].sort((a, b) => a - b))
    }
    expect(s.player.dream.missedAge).toBe(DREAM_DEADLINES[0] + 3)
    expect(s.dreamRival.gateAges).toEqual([26, 44, 62])
    expect(s.dreamRival.missedAge).toBeNull()
    expect(s.dreamRival.first).toEqual(['rival', 'rival', 'rival'])
    expect(rivalScore(s)).toEqual({ won: 0, lost: 3 })
  })
})
