import { describe, expect, test } from 'vitest'
import { otherLandLives } from '../src/engine/bot.ts'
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
  }, 30_000)

  test('同じ人生からは、いつも同じ2人が出る', () => {
    const mine = createGame('world-c', 'me-c', { land: 'valley' })
    expect(otherLandLives(mine)).toEqual(otherLandLives(mine))
  }, 30_000)
})
