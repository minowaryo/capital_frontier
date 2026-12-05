import { LOTTERY_INSIGHT_MIN_FINANCE, LOTTERY_STAKES, PC_PRICE, SHOP_IDS, SHOPS } from '../data/possessions.ts'
import { SKILLS } from '../data/rules.ts'
import { homePrice, homeSellValue, shopValue } from '../engine/game.ts'
import type { Action, GameState } from '../engine/types.ts'
import { cr } from './format.ts'
import { SHOP_PITCH, shopFitNow } from './shops.ts'
import { ActButton, Badge, Card } from './parts.tsx'
import styles from './ui.module.css'

interface Props {
  game: GameState
  dispatch: (action: Action) => void
}

/**
 * Things to buy and sell besides shares (rules §15.2, §15.3, §15.6): a home, a work PC, a shop and
 * lottery tickets. Placed next to the market so that "what to spend on this turn" can be compared.
 */
export function AssetsPanel({ game, dispatch }: Props) {
  const p = game.player
  const shop = p.shop

  return (
    <Card title="持ちもの" aside="株のほかにお金を使う先。時間を進める前ならいつでも">
      <div className={styles.assetRow}>
        <span>
          <span className={styles.jobName}>持ち家</span>
          <span className={styles.jobReq}>
            {p.home
              ? `${p.home.boughtAge}歳で ${cr(p.home.price)} で購入。今の評価額 ${cr(homePrice(game))}（売ると ${cr(homeSellValue(game) ?? 0)}）`
              : '家賃が浮き、生活費が4分の3になる。値段は建設・不動産の株価で動く'}
          </span>
        </span>
        <span className={styles.salary}>{p.home ? <Badge tone="accent">住んでいる</Badge> : cr(homePrice(game))}</span>
        {p.home ? (
          <ActButton game={game} action={{ type: 'SELL_ASSET', assetId: 'home' }} dispatch={dispatch} variant="ghost" showReason>
            売る
          </ActButton>
        ) : (
          <ActButton game={game} action={{ type: 'BUY_ASSET', assetId: 'home' }} dispatch={dispatch} variant="ghost" showReason>
            買う
          </ActButton>
        )}
      </div>

      <div className={styles.assetRow}>
        <span>
          <span className={styles.jobName}>仕事用PC</span>
          <span className={styles.jobReq}>
            {p.pcTurnsLeft > 0
              ? `あと${p.pcTurnsLeft}ターン使える（副業の稼ぎが上がり、学習の経験も増える）`
              : '3ターン（9年）のあいだ、副業の稼ぎが1.3倍、学習の経験が毎ターン +1。売れない'}
          </span>
        </span>
        <span className={styles.salary}>{p.pcTurnsLeft > 0 ? <Badge tone="accent">使用中</Badge> : cr(PC_PRICE)}</span>
        <ActButton game={game} action={{ type: 'BUY_ASSET', assetId: 'pc' }} dispatch={dispatch} variant="ghost" showReason={p.pcTurnsLeft === 0}>
          買う
        </ActButton>
      </div>

      {shop ? (
        <div className={`${styles.assetRow} ${styles.jobCurrent}`}>
          <span>
            <span className={styles.jobName}>{SHOPS[shop.shopId].name}</span>
            <span className={styles.jobReq}>
              {shop.openedAge}歳で開店。評判 {shop.reputation.toFixed(1)}。今の時代：{shopFitNow(game, shop.shopId).text}。店の時間は「時間の使い方」で決める。閉めると {cr(shopValue(game) ?? 0)} 戻る
            </span>
          </span>
          <span className={styles.salary}>
            <Badge tone="accent">営業中</Badge>
          </span>
          <ActButton game={game} action={{ type: 'SELL_ASSET', assetId: shop.shopId }} dispatch={dispatch} variant="ghost" showReason>
            閉める
          </ActButton>
        </div>
      ) : (
        <details className={styles.howto}>
          <summary>お店を開く（{SHOP_IDS.length}種から1軒。開いたら「時間の使い方」で店の時間を決める）</summary>
          {SHOP_IDS.map((id) => {
            const def = SHOPS[id]
            const fit = shopFitNow(game, id)
            return (
              <div key={id} className={styles.assetRow}>
                <span>
                  <span className={styles.jobName}>{def.name}</span>
                  <span className={styles.jobReq}>
                    {SHOP_PITCH[id]}。{SKILLS[def.skill].name}が効く。年の固定費 {cr(def.fixedCostPerYear)}
                  </span>
                  <span className={`${styles.jobReq} ${styles[fit.tone]}`}>今の時代：{fit.text}</span>
                </span>
                <span className={styles.salary}>{cr(def.openingCost)}</span>
                <ActButton game={game} action={{ type: 'BUY_ASSET', assetId: id }} dispatch={dispatch} variant="ghost" showReason>
                  開く
                </ActButton>
              </div>
            )
          })}
        </details>
      )}

      <div className={styles.assetRow}>
        <span>
          <span className={styles.jobName}>宝くじ</span>
          <span className={styles.jobReq}>
            {p.lotteryStake > 0
              ? `今ターンは ${cr(p.lotteryStake)} 分を買った。結果は3年後`
              : p.skills.finance >= LOTTERY_INSIGHT_MIN_FINANCE
                ? '戻りの目安：掛け金の45%（金融の目で見ると、割に合わない）'
                : '1ターンに1回。当たれば大きいが、めったに当たらない'}
          </span>
        </span>
        <span className={styles.lotteryStakes}>
          {LOTTERY_STAKES.map((stake) => (
            <ActButton key={stake} game={game} action={{ type: 'BUY_LOTTERY', stake }} dispatch={dispatch} variant="ghost">
              {cr(stake)}
            </ActButton>
          ))}
        </span>
      </div>
    </Card>
  )
}
