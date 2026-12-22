// The people of the other lands (rules §21.4): plain lives the computer plays in the player's world, for the
// result screen to set beside the player's. Pure like the engine: no randomness of its own.
import { LAND_IDS } from '../data/lands.ts'
import { applyAction, createGame } from './game.ts'
import type { GameState, LandId, PortfolioWeights } from './types.ts'

/** The bot keeps money evenly in the four placements and cash. */
const EVEN: PortfolioWeights = { tech: 20, energy: 20, construction: 20, consumer: 20, cash: 20 }

/** One more step of a bot's life: a pending choice, else its portfolio once, else three years. */
function botStep(s: GameState): GameState {
  const d = s.player.decision
  if (d) {
    // The first option the engine accepts; options are listed bold first (lifeEvents.ts).
    for (const o of d.options) {
      if (!o.available) continue
      const r = applyAction(s, { type: 'RESOLVE_DECISION', optionId: o.id, personId: o.personId, jobId: o.jobId })
      if (r.ok) return r.state
    }
    throw new Error(`bot: no option could be chosen (${d.kind})`)
  }
  if (!s.player.portfolio) {
    const r = applyAction(s, { type: 'SET_PORTFOLIO', weights: EVEN })
    if (r.ok) return r.state
  }
  const r = applyAction(s, { type: 'ADVANCE_TIME' })
  if (!r.ok) throw new Error(`bot: ${r.error.code}`)
  return r.state
}

/** A whole life to 80 born in `land`, in the world of `seed`. */
export function botLife(seed: string, personalSeed: string, land: LandId): GameState {
  let s = createGame(seed, personalSeed, { land })
  // 20 time advances, each with a few choices at most: the guard only stops a bug from looping forever.
  for (let i = 0; i < 400 && !s.finished; i++) s = botStep(s)
  return s
}

/**
 * The people born in the two lands the player was not (rules §21.4), in the same world (the player's seed) and
 * each with a personal seed of their own.
 */
export function otherLandLives(game: GameState): { land: LandId; life: GameState }[] {
  return LAND_IDS.filter((l) => l !== game.player.birthLand).map((land) => ({ land, life: botLife(game.seed, `${game.personalSeed}:${land}`, land) }))
}

/** One step of a life that chooses nothing: the most cautious answer to a pending choice, else three years. */
function idleStep(s: GameState): GameState {
  const d = s.player.decision
  if (d) {
    const tries =
      d.kind === 'event'
        ? [...d.options].reverse().filter((o) => o.available)
        : [{ id: d.kind === 'offer' ? 'decline' : 'reemploy', personId: undefined, jobId: undefined }]
    for (const o of tries) {
      const r = applyAction(s, { type: 'RESOLVE_DECISION', optionId: o.id, personId: o.personId, jobId: o.jobId })
      if (r.ok) return r.state
    }
    throw new Error(`idle: no option could be chosen (${d.kind})`)
  }
  const r = applyAction(s, { type: 'ADVANCE_TIME' })
  if (!r.ok) throw new Error(`idle: ${r.error.code}`)
  return r.state
}

/**
 * 何もしなかったあなた (rules §21.4, S13): the player's own start — the same world, personal seed, birth land and
 * partner preference and dream — lived to 80 without choosing anything: the first plan, no portfolio, no tiles, no shop.
 */
export function idleLife(game: GameState): GameState {
  let s = createGame(game.seed, game.personalSeed, {
    land: game.player.birthLand,
    partnerPreference: game.player.partnerPreference,
    dream: game.player.dream.id,
  })
  for (let i = 0; i < 400 && !s.finished; i++) s = idleStep(s)
  return s
}
