// Measure what a turn asks of the player (playtest 4 gate, item 3: most decisions are not about stocks).
// For fixed seeds, a simple bot plays whole lives. Each turn we count, by kind, how many actions the engine
// would accept (the breadth of choice), and which kinds the bot actually took (the number of decisions).
//
// Usage: npm run measure:decisions [-- --lives 100]
// Needs Node 22.6+ (the npm script passes --experimental-strip-types to import the TS engine directly).
import { applyAction, createGame } from '../src/engine/game.ts'
import { LIFE_ACTION_IDS, REGION_IDS } from '../src/data/lifeActions.ts'
import { SHOP_IDS } from '../src/data/possessions.ts'
import { INDUSTRY_IDS, JOB_IDS } from '../src/data/rules.ts'

const livesArg = process.argv.indexOf('--lives')
const LIVES = livesArg > 0 ? Number(process.argv[livesArg + 1]) : 100
const TILES = 36
const TOWN_OPS = ['buy', 'sell', 'live', 'rent', 'stop_rent', 'repair', 'shop', 'close_shop']
const ASSETS = ['home', 'pc', ...SHOP_IDS]

// Deterministic choices for the bot (the engine's own RNG is not touched).
function botRng(seed) {
  let s = seed >>> 0
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 2 ** 32)
}

const ok = (state, action) => applyAction(state, action).ok

/** Every action the engine would accept now, grouped by kind. */
function candidates(state) {
  const out = { town: [], life: [], possessions: [], job: [] }
  for (let tileId = 0; tileId < TILES; tileId++)
    for (const op of TOWN_OPS) {
      // Opening a shop on a tile takes the kind of shop as well (rules §16.5.1).
      for (const shopId of op === 'shop' ? SHOP_IDS : [undefined]) {
        const a = { type: 'TOWN_ACTION', tileId, op, shopId }
        if (ok(state, a)) out.town.push(a)
      }
    }
  for (const actionId of LIFE_ACTION_IDS) {
    const options = actionId === 'move' ? REGION_IDS : actionId === 'exercise' ? ['start', 'stop'] : [undefined]
    for (const option of options) {
      const a = { type: 'LIFE_ACTION', actionId, option }
      if (ok(state, a)) out.life.push(a)
    }
  }
  for (const assetId of ASSETS)
    for (const type of ['BUY_ASSET', 'SELL_ASSET']) {
      const a = { type, assetId }
      if (ok(state, a)) out.possessions.push(a)
    }
  for (const jobId of JOB_IDS) {
    const a = { type: 'CHANGE_JOB', jobId }
    if (ok(state, a)) out.job.push(a)
  }
  return out
}

const KINDS = ['event', 'town', 'life', 'possessions', 'job', 'plan', 'portfolio']
const LABEL = {
  event: '出来事の選択',
  town: '町のマス',
  life: '人生の行動',
  possessions: '持ちもの',
  job: '転職',
  plan: '時間の配分',
  portfolio: '運用方針（株）',
}
const breadth = Object.fromEntries(KINDS.map((k) => [k, 0]))
const turnsWith = Object.fromEntries(KINDS.map((k) => [k, 0]))
const taken = Object.fromEntries(KINDS.map((k) => [k, 0]))
let turns = 0

function take(state, action, kind) {
  const r = applyAction(state, action)
  if (!r.ok) return state
  taken[kind]++
  return r.state
}

/** Resolve pending decisions with random available options; an option the engine refuses is skipped. */
function resolveAll(state, rand) {
  while (state.player.decision) {
    const avail = state.player.decision.options.filter((o) => o.available)
    const order = avail.map((o) => [rand(), o]).sort((x, y) => x[0] - y[0]).map(([, o]) => o)
    const next = order.map((o) => applyAction(state, { type: 'RESOLVE_DECISION', optionId: o.id, jobId: o.jobId, personId: o.personId })).find((r) => r.ok)
    if (!next) throw new Error(`no option of ${state.player.decision.kind} was accepted at age ${state.age}`)
    taken.event++
    state = next.state
  }
  return state
}

for (let life = 0; life < LIVES; life++) {
  const rand = botRng(life + 1)
  let state = createGame(`measure-${life}`)
  while (!state.finished) {
    turns++
    // Decisions block everything else, so resolve them first (several can chain).
    if (state.player.decision) {
      breadth.event += state.player.decision.options.filter((o) => o.available).length
      turnsWith.event++
    }
    state = resolveAll(state, rand)

    const c = candidates(state)
    for (const kind of ['town', 'life', 'possessions', 'job']) {
      breadth[kind] += c[kind].length
      if (c[kind].length > 0) turnsWith[kind]++
    }
    // Plan and portfolio are always open; count them as one choice each.
    for (const kind of ['plan', 'portfolio']) {
      breadth[kind] += 1
      turnsWith[kind]++
    }

    // The bot: sometimes acts on each kind, so the life moves through different states.
    for (const kind of ['town', 'life', 'possessions', 'job']) {
      if (c[kind].length > 0 && rand() < 0.35) state = take(state, c[kind][Math.floor(rand() * c[kind].length)], kind)
    }
    if (rand() < 0.3) {
      const work = 6 + Math.floor(rand() * 3)
      const study = 10 - work - 1
      state = take(state, { type: 'SET_PLAN', plan: { work, study, network: 1, side: 0, studyFocus: 'finance' } }, 'plan')
    }
    if (state.age === 20 || rand() < 0.3) {
      const weights = Object.fromEntries(INDUSTRY_IDS.map((id) => [id, 0]))
      weights[INDUSTRY_IDS[Math.floor(rand() * INDUSTRY_IDS.length)]] = 30
      weights.cash = 70
      state = take(state, { type: 'SET_PORTFOLIO', weights }, 'portfolio')
    }
    // An action can open a decision of its own (a proposal, a move); resolve it before advancing.
    state = resolveAll(state, rand)
    const r = applyAction(state, { type: 'ADVANCE_TIME' })
    if (!r.ok) throw new Error(`advance refused at age ${state.age}: ${r.error.code}`)
    state = r.state
  }
}

const pct = (n, d) => `${d === 0 ? 0 : Math.round((n / d) * 100)}%`
const totalBreadth = KINDS.reduce((s, k) => s + breadth[k], 0)
const totalTaken = KINDS.reduce((s, k) => s + taken[k], 0)
console.log(`${LIVES} lives, ${turns} turns`)
console.log('種類 | 選べる数/ターン | 選べるターンの割合 | 幅の割合 | Bot が出した回数 | 回数の割合')
for (const k of KINDS) {
  console.log(
    [
      LABEL[k],
      (breadth[k] / turns).toFixed(2),
      pct(turnsWith[k], turns),
      pct(breadth[k], totalBreadth),
      taken[k],
      pct(taken[k], totalTaken),
    ].join(' | '),
  )
}
console.log(`株以外の幅: ${pct(totalBreadth - breadth.portfolio, totalBreadth)}、株以外の回数: ${pct(totalTaken - taken.portfolio, totalTaken)}`)
