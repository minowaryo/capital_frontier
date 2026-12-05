import { useState } from 'react'
import { INDUSTRIES, INDUSTRY_IDS } from '../data/rules.ts'
import { industryParams, maxAffordable, pendingEvents, tradeFeeRate } from '../engine/game.ts'
import type { Action, GameState, IndustryId } from '../engine/types.ts'
import { cr, num, pct, pctChange } from './format.ts'
import { ActButton, Badge, Card, Delta } from './parts.tsx'
import styles from './ui.module.css'

interface Props {
  game: GameState
  dispatch: (action: Action) => void
}

export function MarketPanel({ game, dispatch }: Props) {
  const pending = pendingEvents(game)
  return (
    <Card title="株式市場" aside="今の株価ですぐ売買。価格は「3年進める」で動く">
      {/* Phones only: the news card is far above, so say how many omens are waiting (f1 review). */}
      {pending.length > 0 ? (
        <p className={styles.omenSummary}>
          結果待ちの前兆 {pending.length}件・最短あと{Math.min(...pending.map((p) => p.yearsLeft))}年
        </p>
      ) : null}
      <p className={styles.muted}>売買の手数料 {(tradeFeeRate(game) * 100).toFixed(1)}%（金融の能力が高いほど安い）</p>
      <div>
        {INDUSTRY_IDS.map((id) => (
          // The key includes the age so the quantity resets every turn (intentional).
          <MarketRow
            key={`${id}-${game.age}`}
            game={game}
            industryId={id}
            dispatch={dispatch}
            omens={pending.filter((p) => p.industries.includes(id))}
          />
        ))}
      </div>
    </Card>
  )
}

type Pending = ReturnType<typeof pendingEvents>[number]

function MarketRow({ game, industryId, dispatch, omens }: Props & { industryId: IndustryId; omens: Pending[] }) {
  const [qty, setQty] = useState(1)
  const price = game.world.prices[industryId]
  const held = game.player.holdings[industryId]
  const change = game.lastReport?.priceChanges[industryId]
  const params = industryParams(game.world.nationId, industryId)
  const maxBuy = maxAffordable(game, industryId)
  const name = INDUSTRIES[industryId].name

  return (
    <div className={styles.marketRow}>
      <div>
        <div className={styles.marketName}>
          {name}
          <Badge tone="neutral">配当 {pct(params.dividendYield)}/3年</Badge>
        </div>
        <div className={styles.holding}>
          {held > 0 ? `保有 ${num(held)}株・評価額 ${cr(held * price)}` : '保有なし'}
        </div>
        {/* Omens that can move this industry, whatever the outcome (f1 review S5). Direction is not shown. */}
        {omens.map((o) => (
          <div key={o.eventId} className={styles.rowOmen}>
            前兆「{o.omen}」あと{o.yearsLeft}年
          </div>
        ))}
      </div>
      <div className={styles.marketPrice}>
        <span className={styles.price}>{num(price)}</span>
        {change ? <Delta value={change.after - change.before} text={pctChange(change.before, change.after)} /> : null}
      </div>
      <div className={styles.trade}>
        <input
          className={styles.qty}
          type="number"
          min={1}
          step={1}
          value={qty}
          onChange={(e) => setQty(Math.max(1, Math.floor(Number(e.target.value) || 1)))}
          aria-label={`${name}の数量`}
        />
        <button type="button" className={styles.ghost} disabled={maxBuy === 0} onClick={() => setQty(Math.max(1, maxBuy))}>
          最大{maxBuy > 0 ? `${num(maxBuy)}` : ''}
        </button>
        <button type="button" className={styles.ghost} disabled={held === 0} onClick={() => setQty(Math.max(1, held))}>
          全株
        </button>
        <ActButton game={game} action={{ type: 'BUY_STOCK', industryId, quantity: qty }} dispatch={dispatch} showReason>
          買う
        </ActButton>
        <ActButton game={game} action={{ type: 'SELL_STOCK', industryId, quantity: qty }} dispatch={dispatch} showReason={held > 0}>
          売る
        </ActButton>
      </div>
    </div>
  )
}
