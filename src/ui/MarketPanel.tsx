import { useState } from 'react'
import { INDUSTRY_IDS, YEARS_PER_TURN } from '../data/rules.ts'
import {
  averageCost,
  cashReserve,
  industryParams,
  investable,
  pendingEvents,
  portfolioTargets,
  stockValue,
  tradeFeeRate,
  unrealizedPnl,
} from '../engine/game.ts'
import type { Action, GameState, IndustryId, PortfolioWeights } from '../engine/types.ts'
import { cr, num, pct, pctChange, signedCr } from './format.ts'
import { LAND_TEXT } from '../data/landText.ts'
import { placementName, placementsEraLine, stakeWords } from './land.ts'
import { ActButton, Badge, Card, Delta, Meter } from './parts.tsx'
import styles from './ui.module.css'

interface Props {
  game: GameState
  dispatch: (action: Action) => void
}

/** Weights move in steps of 10% (rules §18.1). */
const STEP = 10
const ALL_CASH: PortfolioWeights = { tech: 0, energy: 0, construction: 0, consumer: 0, cash: 100 }

const same = (a: PortfolioWeights, b: PortfolioWeights) => INDUSTRY_IDS.every((id) => a[id] === b[id]) && a.cash === b.cash

/**
 * 運用方針 (rules §18, playtest #3 「株のポチポチ」): the player sets the share of each industry and of cash
 * in steps of 10%; the engine trades to match at once and again after every time advance. Reading the omens
 * and changing the policy is the prediction game; there are no per-share buttons.
 */
export function MarketPanel({ game, dispatch }: Props) {
  // A new policy or a new turn starts the draft again from the policy in force.
  return <PolicyEditor key={`${game.age}-${JSON.stringify(game.player.portfolio)}`} game={game} dispatch={dispatch} />
}

function PolicyEditor({ game, dispatch }: Props) {
  const current = game.player.portfolio
  const [draft, setDraft] = useState<PortfolioWeights>(current ?? ALL_CASH)
  const pending = pendingEvents(game)
  const money = investable(game)
  const reserve = cashReserve(game)
  const targets = portfolioTargets(game, draft)
  const changed = !same(draft, current ?? ALL_CASH)
  const stake = stakeWords(game)

  const step = (id: IndustryId, delta: number) => {
    const next = draft[id] + delta
    const cash = draft.cash - delta
    if (next < 0 || cash < 0) return
    setDraft({ ...draft, [id]: next, cash })
  }

  return (
    <Card title="お金の置き場所" aside="割合を決めると、今すぐと 3 年ごとに、その割合に整える">
      {/* The means of keeping money change with the era and the people (rules §18.3); this era's are shares and cash. */}
      <p className={styles.policyEra}>{placementsEraLine(game)}</p>
      {/* Phones only: the news card is far above, so say how many omens are waiting (f1 review). */}
      {pending.length > 0 ? (
        <p className={styles.omenSummary}>
          結果待ちの前兆 {pending.length}件・最短あと{Math.min(...pending.map((p) => p.yearsLeft))}年
        </p>
      ) : null}
      <p className={styles.note}>
        ニュースの前兆を読んで、{stake.word}の割合を決めるのが基本。{game.player.land === 'town' ? '上がりそうな業種を厚く、下がりそうな業種を薄くする。' : '上がりそうなものを厚く、下がりそうなものを薄くする。'}割合は 3 年ごとに自動で整う。
        6年先に結果が出る前兆には途中で「続報」が入り、結末の手掛かりになる（外れることもある）。
      </p>
      <p className={styles.muted}>
        運用に回す額 <strong className="num">{cr(money)}</strong>（{stake.word}の評価額 {cr(stockValue(game))} と現金から、手元の備え {cr(reserve)}{' '}
        を除いた分。現金が備えを下回ったら、{stake.word}を売って埋める）。売買の手数料 {(tradeFeeRate(game) * 100).toFixed(1)}%
      </p>
      {money === 0 ? (
        <p className={styles.policyGoal}>
          手元の備え {cr(reserve)} に、あと <strong className="num">{cr(reserve - game.player.cash - stockValue(game))}</strong>{' '}
          届いていません。届いたら、この方針で運用が始まります。
        </p>
      ) : null}

      <div>
        {INDUSTRY_IDS.map((id) => (
          <PolicyRow
            key={id}
            game={game}
            industryId={id}
            weight={draft[id]}
            target={targets[id]}
            canAdd={draft.cash >= STEP}
            investing={money > 0}
            budget={Math.floor((money * draft[id]) / 100)}
            onStep={(d) => step(id, d)}
            omens={pending.filter((p) => p.industries.includes(id))}
          />
        ))}
        <div className={styles.marketRow}>
          <div>
            <div className={styles.marketName}>現金</div>
            <div className={styles.holding}>{stake.word}に回さない分。手元の備えは、これとは別に残す</div>
          </div>
          <div className={styles.policyWeight}>
            <span className={styles.policyValue}>{draft.cash}%</span>
          </div>
          <div className={styles.policyMeter}>
            <Meter value={draft.cash / STEP} max={100 / STEP} label="現金の割合" />
          </div>
        </div>
      </div>

      <div className={styles.policyFoot}>
        {changed ? (
          <>
            <ActButton game={game} action={{ type: 'SET_PORTFOLIO', weights: draft }} dispatch={dispatch} variant="primary" showReason>
              この方針にする（今すぐ整える）
            </ActButton>
            <button type="button" className={styles.ghost} onClick={() => setDraft(current ?? ALL_CASH)}>
              元に戻す
            </button>
          </>
        ) : (
          <p className={styles.note}>
            {current ? '今の方針。3 年ごとに、この割合に自動で整える。前兆を見て、いつでも変えられる。' : `まだ方針を決めていない（すべて現金）。＋で${stake.word}の割合を決める。`}
          </p>
        )}
      </div>
    </Card>
  )
}

type Pending = ReturnType<typeof pendingEvents>[number]

function PolicyRow({
  game,
  industryId,
  weight,
  target,
  canAdd,
  investing,
  budget,
  onStep,
  omens,
}: {
  game: GameState
  industryId: IndustryId
  weight: number
  target: number
  canAdd: boolean
  /** False while nothing can be invested: the target shares would all read 0 (f1 review). */
  investing: boolean
  /** The money this weight aims at, to say when it does not reach one share (f1 review). */
  budget: number
  onStep: (delta: number) => void
  omens: Pending[]
}) {
  const price = game.world.prices[industryId]
  const held = game.player.holdings[industryId]
  const change = game.lastReport?.priceChanges[industryId]
  const params = industryParams(game.world.nationId, industryId)
  const name = placementName(game, industryId)
  const stake = stakeWords(game)
  const land = game.player.land
  const diff = target - held

  return (
    <div className={styles.marketRow}>
      <div className={`${styles.marketName} ${styles.policyName}`}>
        {name}
        <Badge tone="neutral">配当 {pct(params.dividendYield)}/3年</Badge>
        {land !== 'town' ? <span className={styles.holding}>{LAND_TEXT[land].placements[industryId].description}</span> : null}
      </div>
      <div>
        <div className={styles.policyPrice}>
          <span className={styles.holding}>{stake.price}</span>
          <span className={styles.price}>{num(price)}</span>
          {change ? <Delta value={change.after - change.before} text={pctChange(change.before, change.after)} /> : null}
        </div>
        {/* Omens that can move this industry, whatever the outcome (f1 review S5). Direction is not shown. */}
        {omens.map((o) => (
          <div key={o.eventId} className={styles.rowOmen}>
            {o.yearsLeft <= YEARS_PER_TURN ? <Badge tone="omen">次の3年で結末</Badge> : null} 前兆「{o.omen}」あと{o.yearsLeft}年
          </div>
        ))}
      </div>
      <div className={styles.policyWeight}>
        <button type="button" className={styles.ghost} disabled={weight === 0} aria-label={`${name}を${STEP}%減らす`} onClick={() => onStep(-STEP)}>
          −
        </button>
        <span className={styles.policyValue}>{weight}%</span>
        <button type="button" className={styles.ghost} disabled={!canAdd} aria-label={`${name}を${STEP}%増やす`} onClick={() => onStep(STEP)}>
          ＋
        </button>
      </div>
      <div className={styles.policyMeter}>
        <Meter value={weight / STEP} max={100 / STEP} label={`${name}の割合`} />
        {investing && weight > 0 && target === 0 ? (
          <span className={styles.holding}>
            この割合だと {cr(budget)}。1{stake.unit} {cr(price)} に届かない
          </span>
        ) : investing ? (
          <span className={styles.holding}>
            この割合だと {num(target)}{stake.unit}{diff !== 0 ? `（今 ${num(held)}${stake.unit}から ${diff > 0 ? '+' : '−'}${num(Math.abs(diff))}）` : ''}
          </span>
        ) : null}
      </div>
      {held > 0 ? <Holding game={game} industryId={industryId} /> : null}
    </div>
  )
}

/** Holdings at a glance (playtest #2, rules §18.3): shares, average cost, unrealized gain and dividends so far. */
function Holding({ game, industryId }: { game: GameState; industryId: IndustryId }) {
  const held = game.player.holdings[industryId]
  const price = game.world.prices[industryId]
  const avg = averageCost(game, industryId)
  const pnl = unrealizedPnl(game, industryId)
  const cost = game.player.costBasis[industryId]
  const dividends = game.player.dividendsReceived[industryId]
  return (
    <div className={`${styles.holdBox} ${styles.policyHold}`}>
      <span className={styles.holdQty}>保有 {num(held)}{stakeWords(game).unit}</span>
      <span className={styles.holding}>評価額 {cr(held * price)}</span>
      {avg !== null ? <span className={styles.holding}>平均 {num(Math.floor(avg))}で取得</span> : null}
      <span className={styles.holding}>
        含み損益 <Delta value={pnl} text={`${signedCr(pnl)}${cost > 0 ? `（${pctChange(cost, cost + pnl)}）` : ''}`} />
      </span>
      {dividends > 0 ? <span className={styles.holding}>受け取った配当 {cr(dividends)}</span> : null}
    </div>
  )
}
