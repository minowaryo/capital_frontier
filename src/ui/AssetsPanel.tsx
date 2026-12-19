import { LOTTERY_INSIGHT_MIN_FINANCE, LOTTERY_STAKES, PC_PRICE, SHOP_IDS, SHOPS } from '../data/possessions.ts'
import type { Action, GameState } from '../engine/types.ts'
import { cr } from './format.ts'
import { tileName } from './changeText.ts'
import { shopFitNow } from './shops.ts'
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

  return (
    <Card title="持ちもの" aside="家とお店は「町」のタブで。時間を進める前ならいつでも">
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

      {p.shops.length > 0 ? (
        p.shops.map((shop, i) => (
          <div key={shop.tileId} className={`${styles.assetRow} ${styles.jobCurrent}`}>
            <span>
              <span className={styles.jobName}>{SHOPS[shop.shopId].name}</span>
              <span className={styles.jobReq}>
                {shop.openedAge}歳で開店。評判 {shop.reputation.toFixed(1)}。{i === 0 ? 'あなたが立つ店' : 'あなたは立っていない'}・雇った人 {shop.staff}。今の時代：{shopFitNow(game, shop.shopId).text}。店の時間は「時間と仕事」で、人を雇う・閉めるのは「町」の{tileName(shop.tileId, game)}のマスで
              </span>
            </span>
            <span className={styles.salary}>
              <Badge tone="accent">営業中</Badge>
            </span>
          </div>
        ))
      ) : (
        <p className={styles.note}>お店は「町」のタブで、自分のマスに開く（{SHOP_IDS.length}種から1軒）。人通りの多いマスほど客が来る。</p>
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
