// Measure how far each life dream gets (rules §22): for every dream, a simple bot that chases it plays whole
// lives, and we count how many lives pass each gate. The target (rules §22.4): a player who chases the dream
// passes gate 1 in most lives, gate 2 in about half, gate 3 in a quarter to a third.
//
// Usage: npm run measure:dreams [-- --lives 60]
// Needs Node 22.6+ (the npm script passes --experimental-strip-types to import the TS engine directly).
import { applyAction, createGame, pendingEvents, shopProjection, tilePrice, tileTraffic } from '../src/engine/game.ts'
import { EVENTS } from '../src/data/rules.ts'
import { DREAM_IDS, DREAMS } from '../src/data/dreams.ts'
import { DISTRICTS } from '../src/data/town.ts'

const livesArg = process.argv.indexOf('--lives')
const LIVES = livesArg > 0 ? Number(process.argv[livesArg + 1]) : 60

/** Applies an action if the engine accepts it; otherwise keeps the state. */
const tryAct = (s, a) => {
  const r = applyAction(s, a)
  return r.ok ? r.state : s
}

function decide(s, style) {
  for (let i = 0; i < 3 && s.player.decision; i++) {
    const d = s.player.decision
    let optionId
    if (d.kind === 'event') {
      const options = d.options.filter((o) => o.available)
      optionId = (style === 'active' ? options[0] : options[options.length - 1]).id
      const r = applyAction(s, { type: 'RESOLVE_DECISION', optionId, personId: options[0].personId })
      if (r.ok) {
        s = r.state
        continue
      }
      // Fall back to any option the engine accepts.
      for (const o of options) {
        const r2 = applyAction(s, { type: 'RESOLVE_DECISION', optionId: o.id, personId: o.personId })
        if (r2.ok) {
          s = r2.state
          break
        }
      }
      continue
    }
    if (d.kind === 'offer') {
      s = style === 'active' ? tryAct(s, { type: 'RESOLVE_DECISION', optionId: 'accept', jobId: d.options[0].jobId }) : tryAct(s, { type: 'RESOLVE_DECISION', optionId: 'decline' })
      continue
    }
    s = tryAct(s, { type: 'RESOLVE_DECISION', optionId: 'reemploy' })
  }
  return s
}

const tiles = (s) => s.world.town.layout.map((_, tileId) => tileId)
const hasBuilding = (s, tileId) => DISTRICTS[s.world.town.layout[tileId]].building
const owned = (s, tileId) => s.player.tiles.some((t) => t.tileId === tileId)

/** Buys the cheapest tiles the engine sells (optionally only with a building) while cash stays above `keep`. */
function buyCheapest(s, keep, buildingOnly, max) {
  const order = tiles(s)
    .filter((t) => !owned(s, t) && (!buildingOnly || hasBuilding(s, t)))
    .sort((a, b) => tilePrice(s, a) - tilePrice(s, b))
  let bought = 0
  for (const tileId of order) {
    if (bought >= max) break
    if (s.player.cash - tilePrice(s, tileId) < keep) continue
    const next = tryAct(s, { type: 'TOWN_ACTION', tileId, op: 'buy' })
    if (next !== s) {
      s = next
      bought += 1
    }
  }
  return s
}

/** Buys the busiest building tile the money allows while cash stays above `keep` (a shopkeeper's site). */
function buyBusiest(s, keep) {
  const order = tiles(s)
    .filter((t) => !owned(s, t) && hasBuilding(s, t) && s.player.cash - tilePrice(s, t) >= keep)
    .sort((a, b) => tileTraffic(s, b).total - tileTraffic(s, a).total)
  for (const tileId of order) {
    const next = tryAct(s, { type: 'TOWN_ACTION', tileId, op: 'buy' })
    if (next !== s) return next
  }
  return s
}

const POLICY = {
  shopkeeper(s) {
    s = decide(s, 'passive')
    if (s.player.shops.length < 3) {
      const free = s.player.tiles.find((t) => t.use === 'none' && hasBuilding(s, t.tileId))
      // A diner grows the furthest (reputation top 2); a food truck when money is short.
      if (free) for (const shopId of ['diner', 'food_truck']) s = s.player.tiles.find((t) => t.tileId === free.tileId)?.use === 'none' ? tryAct(s, { type: 'TOWN_ACTION', tileId: free.tileId, op: 'shop', shopId }) : s
      else s = buyBusiest(s, 300)
    }
    // Own hours in the shops: 6 of the 10 before retirement, all of work's after.
    if (s.player.shops.length > 0 && s.player.plan.shop < 6) {
      const moved = Math.min(s.player.plan.work, 6 - s.player.plan.shop)
      s = tryAct(s, { type: 'SET_PLAN', plan: { ...s.player.plan, work: s.player.plan.work - moved, shop: s.player.plan.shop + moved } })
    }
    // Close a shop that keeps losing money (the worst first) once it has had two turns.
    const proj = shopProjection(s)
    const worst = proj?.shops.filter((x) => x.profit < 0 && s.age - x.shop.openedAge >= 6).sort((a, b) => a.profit - b.profit)[0]
    if (worst && s.player.shops.length > 1) s = tryAct(s, { type: 'TOWN_ACTION', tileId: worst.shop.tileId, op: 'close_shop' })
    for (const shop of s.player.shops) if (shop.staff + shop.family < 2 && s.player.cash > 1500) s = tryAct(s, { type: 'TOWN_ACTION', tileId: shop.tileId, op: 'hire' })
    // Wear lowers a shop's top reputation (rules §16.5.1): repair the shop tiles when money allows.
    for (const t of s.player.tiles) if (t.use === 'shop' && t.damage >= 15) s = tryAct(s, { type: 'TOWN_ACTION', tileId: t.tileId, op: 'repair' })
    return s
  },
  landlord(s) {
    s = decide(s, 'passive')
    if (s.player.tiles.length < 8) s = buyCheapest(s, 300, false, 3)
    for (const t of s.player.tiles) if (t.use === 'none' && hasBuilding(s, t.tileId)) s = tryAct(s, { type: 'TOWN_ACTION', tileId: t.tileId, op: 'rent' })
    // Keep the tiles in repair: worn tiles pull the town's vigor down (rules §16.4).
    for (const t of s.player.tiles) if (t.damage >= 20) s = tryAct(s, { type: 'TOWN_ACTION', tileId: t.tileId, op: 'repair' })
    return s
  },
  family(s) {
    s = decide(s, 'active')
    if (!s.player.partner && s.age < 60) s = tryAct(s, { type: 'LIFE_ACTION', actionId: 'seek_partner' })
    if (s.player.partner?.status === 'dating') s = tryAct(s, { type: 'LIFE_ACTION', actionId: 'propose' })
    // Two children by the player's own wish (rules §22.5), one per turn while money allows.
    if (s.player.children.length < 2 && s.player.cash > 600) s = tryAct(s, { type: 'LIFE_ACTION', actionId: 'wish_child' })
    return s
  },
  career(s) {
    return decide(s, 'active')
  },
  investor(s) {
    s = decide(s, 'passive')
    // A reader of omens: each pending event's expected price change per industry, from its outcomes' odds.
    // Weights are in 10% steps (rules §18.2): 20 per industry expected to rise, nothing in those expected to fall.
    const expected = { tech: 0, energy: 0, construction: 0, consumer: 0 }
    for (const e of pendingEvents(s)) {
      for (const o of EVENTS[e.eventId].outcomes) for (const [id, m] of Object.entries(o.modifiers)) expected[id] += o.probability * m
    }
    const weights = { tech: 0, energy: 0, construction: 0, consumer: 0, cash: 0 }
    const rising = Object.keys(expected).filter((id) => expected[id] > 0.02).sort((a, b) => expected[b] - expected[a])
    const flat = Object.keys(expected).filter((id) => Math.abs(expected[id]) <= 0.02)
    for (const id of rising.slice(0, 3)) weights[id] = rising.length === 1 ? 60 : rising.length === 2 ? 30 : 20
    for (const id of flat) if (weights.tech + weights.energy + weights.construction + weights.consumer < 80) weights[id] += 10
    weights.cash = 100 - weights.tech - weights.energy - weights.construction - weights.consumer
    return tryAct(s, { type: 'SET_PORTFOLIO', weights })
  },
  freedom(s) {
    s = decide(s, 'passive')
    if (s.age < 60) s = tryAct(s, { type: 'SET_PLAN', plan: { ...s.player.plan, work: Math.min(s.player.plan.work, 8), side: 0 } })
    // Staying well is half of this dream: keep exercising, and after 60 put the freed hours into study (purpose).
    if (!s.player.exercising) s = tryAct(s, { type: 'LIFE_ACTION', actionId: 'exercise', option: 'start' })
    return tryAct(s, { type: 'SET_PORTFOLIO', weights: { tech: 30, energy: 20, construction: 20, consumer: 20, cash: 10 } })
  },
}

console.log(`lives per dream: ${LIVES}`)
// `--trace <dream>` prints one life of the bot turn by turn, to see why a gate is missed.
const traceArg = process.argv.indexOf('--trace')
if (traceArg > 0) {
  const dream = process.argv[traceArg + 1]
  let s = structuredClone(createGame(`dream-${dream}-1`))
  s.player.dream = { id: dream, offered: [dream], gateAges: [], missedAge: null }
  while (!s.finished) {
    s = decide(POLICY[dream](s), 'passive')
    const shops = s.player.shops.map((x) => `${x.shopId}:${x.reputation}/${x.staff}`).join(' ')
    console.log(s.age, 'cash', s.player.cash, 'plan', JSON.stringify(s.player.plan), 'tiles', s.player.tiles.length, 'shops', shops, 'gates', s.player.dream.gateAges.join(','))
    const r = applyAction(s, { type: 'ADVANCE_TIME' })
    if (!r.ok) break
    s = r.state
  }
  process.exit(0)
}
for (const dream of DREAM_IDS) {
  const gates = [0, 0, 0]
  // Rules §23.5: who passed each gate first, the player or the same-year rival.
  const won = [0, 0, 0]
  const lost = [0, 0, 0]
  const rivalGates = [0, 0, 0]
  for (let i = 0; i < LIVES; i++) {
    const seed = `dream-${dream}-${i}`
    let s = structuredClone(createGame(seed))
    s.player.dream = { id: dream, offered: [dream], gateAges: [], missedAge: null }
    for (let turn = 0; turn < 25 && !s.finished; turn++) {
      s = POLICY[dream](s)
      s = decide(s, dream === 'family' ? 'active' : 'passive')
      const r = applyAction(s, { type: 'ADVANCE_TIME' })
      if (!r.ok) break
      s = r.state
    }
    for (let g = 0; g < s.player.dream.gateAges.length; g++) gates[g] += 1
    for (let g = 0; g < s.dreamRival.gateAges.length; g++) rivalGates[g] += 1
    s.dreamRival.first.forEach((f, g) => {
      if (f === 'me') won[g] += 1
      if (f === 'rival') lost[g] += 1
    })
  }
  const pct = (n) => `${Math.round((n / LIVES) * 100)}%`.padStart(4)
  const race = [0, 1, 2].map((g) => `${won[g]}-${lost[g]}`.padStart(5)).join(' ')
  // Rules §23.5: the share won counts every life (no race included), with the no-race count beside it (Codex R-09).
  const winPct = [0, 1, 2].map((g) => pct(won[g])).join(' ')
  const none = [0, 1, 2].map((g) => String(LIVES - won[g] - lost[g]).padStart(2)).join(' ')
  console.log(
    `${DREAMS[dream].name.padEnd(10, '　')} gate1 ${pct(gates[0])}  gate2 ${pct(gates[1])}  gate3 ${pct(gates[2])}` +
      `   rival ${pct(rivalGates[0])} ${pct(rivalGates[1])} ${pct(rivalGates[2])}   won-lost ${race}` +
      `   won ${winPct}   no race ${none}`,
  )
}
