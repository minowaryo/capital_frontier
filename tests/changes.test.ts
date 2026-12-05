import { describe, expect, test } from 'vitest'
import { applyAction, createGame, homePrice, lifeEventDecision } from '../src/engine/game.ts'
import { stateChanges } from '../src/engine/changes.ts'
import type { Action, GameState, LifeEventId } from '../src/engine/types.ts'

function act(state: GameState, action: Action): GameState {
  const result = applyAction(state, action)
  if (!result.ok) throw new Error(`${action.type} rejected: ${result.error.code}`)
  return result.state
}

/** A fresh game at a fixed age with enough cash and no era, so a choice changes only what it says. */
function base(patch: (s: GameState) => void = () => {}): GameState {
  const s = structuredClone(createGame('changes-1'))
  s.age = 32
  s.world.trends = []
  s.world.shifts = []
  s.world.activeEvents = []
  s.player.cash = 5000
  s.player.region = 'suburb'
  patch(s)
  return s
}

function withEvent(s: GameState, eventId: LifeEventId): GameState {
  const x = structuredClone(s)
  x.player.decision = lifeEventDecision(x, eventId, 0.5)
  x.player.eventRoll = 0.5
  return x
}

const choose = (s: GameState, optionId: string) => act(s, { type: 'RESOLVE_DECISION', optionId })

describe('選んだ結果の差分（P3-6）', () => {
  test('臨時ボーナスを貯めると、現金 +X だけが差分になる', () => {
    const before = withEvent(base(), 'bonus')
    const x = before.player.decision!.amount!
    expect(stateChanges(before, choose(before, 'save'))).toEqual([{ kind: 'cash', delta: x }])
  })

  test('一緒に暮らすと、パートナーの変化・立った印・達成が差分になる', () => {
    const before = withEvent(base((s) => (s.player.partner = { status: 'dating', since: 26, income: 0 })), 'move_in')
    const changes = stateChanges(before, choose(before, 'live'))
    expect(changes).toContainEqual({ kind: 'partner', from: 'dating', to: 'living' })
    expect(changes).toContainEqual({ kind: 'flag', flag: 'partnered' })
    expect(changes).toContainEqual({ kind: 'milestone', id: 'partner' })
  })

  test('部署を変えると、仕事の稼ぎの一時的な倍率が差分になる', () => {
    const before = withEvent(base((s) => (s.player.jobId = 'clerk')), 'workplace')
    expect(stateChanges(before, choose(before, 'transfer'))).toEqual([
      { kind: 'modifier', target: 'work', multiplier: 0.9, turns: 1 },
    ])
  })

  test('家を買うと、現金の減り・持ち家・達成が差分になる', () => {
    const before = base()
    const price = homePrice(before)
    expect(stateChanges(before, act(before, { type: 'BUY_ASSET', assetId: 'home' }))).toEqual([
      { kind: 'cash', delta: -price },
      { kind: 'home', owned: true },
      { kind: 'milestone', id: 'home_owner' },
    ])
  })

  test('師に学ぶと、能力・人脈など動いた値がそれぞれ差分になる', () => {
    const before = withEvent(base((s) => (s.player.skills = { finance: 2, tech: 2, social: 2 })), 'mentor')
    const after = choose(before, 'change')
    const changes = stateChanges(before, after)
    for (const skill of ['finance', 'tech', 'social'] as const) {
      const delta = after.player.skills[skill] - before.player.skills[skill]
      if (delta !== 0) expect(changes).toContainEqual({ kind: 'skill', skill, delta })
    }
    expect(changes).toContainEqual({ kind: 'flag', flag: 'mentored' })
  })

  test('何も変えない選択の差分は空', () => {
    const before = withEvent(base(), 'mentor')
    expect(stateChanges(before, choose(before, 'decline'))).toEqual([])
  })
})
