import { describe, expect, test } from 'vitest'
import { idleLife, otherLandLives } from '../src/engine/bot.ts'
import { LIFE_EVENTS } from '../src/data/lifeEvents.ts'
import { applyAction, createGame } from '../src/engine/game.ts'
import type { GameState } from '../src/engine/types.ts'

/** Plays to 80 choosing the first option that the engine accepts, without any other action. */
function plainLife(start: GameState): GameState {
  let s = start
  while (!s.finished) {
    while (s.player.decision) {
      const d = s.player.decision
      const next = d.options
        .filter((o) => o.available)
        .map((o) => applyAction(s, { type: 'RESOLVE_DECISION', optionId: o.id, personId: o.personId, jobId: o.jobId }))
        .find((r) => r.ok)
      if (!next || !next.ok) throw new Error('no option')
      s = next.state
    }
    const r = applyAction(s, { type: 'ADVANCE_TIME' })
    if (!r.ok) throw new Error(r.error.code)
    s = r.state
  }
  return s
}

// rules §21.4: the result screen shows the people born in the other two lands, lived by a bot in the same world.
describe('同じ時代を生きたほかの土地の人（rules §21.4）', () => {
  test('生まれていない2つの土地の人生を、80歳まで、同じ世界の系列で生きる', () => {
    const mine = plainLife(createGame('world-b', 'me-b', { land: 'sea' }))
    const lives = otherLandLives(mine)
    expect(lives.map((l) => l.land)).toEqual(['town', 'valley'])
    for (const { land, life } of lives) {
      expect(life.finished).toBe(true)
      expect(life.player.land).toBe(land)
      // The same world: the same nation, events and prices to the end (rules §21.5)
      expect(life.world.nationId).toBe(mine.world.nationId)
      expect(life.world.prices).toEqual(mine.world.prices)
      expect(life.eventRecords.map((r) => [r.eventId, r.resolvedAge])).toEqual(mine.eventRecords.map((r) => [r.eventId, r.resolvedAge]))
      // Someone else: not the player's personal stream
      expect(life.personalSeed).not.toBe(mine.personalSeed)
    }
  })

  test('同じ人生からは、いつも同じ2人が出る', () => {
    const mine = createGame('world-c', 'me-c', { land: 'valley' })
    expect(otherLandLives(mine)).toEqual(otherLandLives(mine))
  })
})

// rules §21.4 (S13): the same start, lived without choosing anything, to compare the player's choices with.
describe('何もしなかったあなた（rules §21.4）', () => {
  test('同じ世界・同じ生まれで80歳まで生き、方針もマスも店も持たず、時間の配分は始まりのまま', () => {
    const start = createGame('world-d', 'me-d', { land: 'valley', partnerPreference: 'women' })
    const mine = plainLife(start)
    const idle = idleLife(mine)
    expect(idle.finished).toBe(true)
    // The same person: the same personal seed, origin, land and preference
    expect(idle.personalSeed).toBe(mine.personalSeed)
    expect(idle.player.originId).toBe(mine.player.originId)
    expect(idle.player.birthLand).toBe('valley')
    expect(idle.player.partnerPreference).toBe('women')
    // The same world (rules §21.5)
    expect(idle.world.prices).toEqual(mine.world.prices)
    expect(idle.eventRecords.map((r) => [r.eventId, r.resolvedAge])).toEqual(mine.eventRecords.map((r) => [r.eventId, r.resolvedAge]))
    // Nothing chosen
    expect(idle.player.portfolio).toBeNull()
    expect(idle.player.tiles).toEqual([])
    expect(idle.player.shops).toEqual([])
    expect(idle.player.plan).toEqual(start.player.plan)
    expect(idle.player.land).toBe('valley')
  })

  test('出来事では並びの最後の選択肢を選ぶ（条件つきの選択肢がない出来事で確かめる）', () => {
    let checked = 0
    for (const seed of ['e1', 'e2', 'e3', 'e4']) {
      const idle = idleLife(plainLife(createGame(`world-${seed}`, `me-${seed}`)))
      for (const e of idle.player.lifeEvents) {
        const options = LIFE_EVENTS[e.eventId].options
        if (options.some((o) => o.requires)) continue
        expect(e.optionId).toBe(options[options.length - 1].id)
        checked++
      }
    }
    expect(checked).toBeGreaterThan(5)
  })

  test('自分が何をしても、何もしなかったあなたは変わらない', () => {
    const start = createGame('world-f', 'me-f')
    const played = plainLife(start)
    const moved = applyAction(start, { type: 'SET_PORTFOLIO', weights: { tech: 100, energy: 0, construction: 0, consumer: 0, cash: 0 } })
    if (!moved.ok) throw new Error(moved.error.code)
    expect(idleLife(plainLife(moved.state))).toEqual(idleLife(played))
  })
})
