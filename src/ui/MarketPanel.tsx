import { useState } from 'react'
import { INDUSTRIES, INDUSTRY_IDS } from '../data/rules.ts'
import { industryParams, maxAffordable } from '../engine/game.ts'
import type { Action, GameState, IndustryId } from '../engine/types.ts'
import { num, pct, pctChange, tone } from './format.ts'
import styles from './ui.module.css'

interface Props {
  game: GameState
  dispatch: (action: Action) => void
}

export function MarketPanel({ game, dispatch }: Props) {
  return (
    <div className={styles.panel}>
      <h2>株式市場</h2>
      <div className={styles.tableWrap}>
        <table className={styles.table}>
          <thead>
            <tr>
              <th>業種</th>
              <th className="num">株価</th>
              <th className="num">前回比</th>
              <th className="num">配当/3年</th>
              <th className="num">保有</th>
              <th className="num">評価額</th>
              <th>売買</th>
            </tr>
          </thead>
          <tbody>
            {INDUSTRY_IDS.map((id) => (
              <MarketRow key={`${id}-${game.age}`} game={game} industryId={id} dispatch={dispatch} />
            ))}
          </tbody>
        </table>
      </div>
      <p className={styles.muted}>売買は今の株価で即時に成立します。価格は「3年進める」で動きます。</p>
    </div>
  )
}

function MarketRow({ game, industryId, dispatch }: Props & { industryId: IndustryId }) {
  const [qty, setQty] = useState(1)
  const price = game.world.prices[industryId]
  const held = game.player.holdings[industryId]
  const change = game.lastReport?.priceChanges[industryId]
  const params = industryParams(game.world.nationId, industryId)
  const maxBuy = maxAffordable(game, industryId)

  return (
    <tr>
      <td title={`基礎成長 ${pct(params.baseGrowth)} / 値動き ±${pct(params.volatility)}`}>
        {INDUSTRIES[industryId].name}
      </td>
      <td className="num">{num(price)}</td>
      <td className={`num ${change ? styles[tone(change.after - change.before)] : styles.flat}`}>
        {change ? pctChange(change.before, change.after) : '—'}
      </td>
      <td className="num">{pct(params.dividendYield)}</td>
      <td className="num">{num(held)}</td>
      <td className="num">{num(held * price)}</td>
      <td>
        <div className={styles.actions}>
          <input
            className={styles.qty}
            type="number"
            min={1}
            step={1}
            value={qty}
            onChange={(e) => setQty(Math.max(1, Math.floor(Number(e.target.value) || 1)))}
            aria-label={`${INDUSTRIES[industryId].name}の数量`}
          />
          <button type="button" onClick={() => dispatch({ type: 'BUY_STOCK', industryId, quantity: qty })}>
            買う
          </button>
          <button type="button" onClick={() => dispatch({ type: 'SELL_STOCK', industryId, quantity: qty })}>
            売る
          </button>
          <button type="button" disabled={maxBuy === 0} onClick={() => setQty(Math.max(1, maxBuy))} title="今の現金で買える最大数">
            最大{maxBuy > 0 ? `(${num(maxBuy)})` : ''}
          </button>
          <button type="button" disabled={held === 0} onClick={() => setQty(Math.max(1, held))} title="保有数を入力">
            全株
          </button>
        </div>
      </td>
    </tr>
  )
}
