import { CHILD_AGE_MAX, CHILD_AGE_MIN, CHILDREN_MAX } from '../data/family.ts'
import { PEOPLE } from '../data/people.ts'
import {
  CHECKUP_COST,
  CHECKUP_TURNS,
  EXERCISE_COST_PER_TURN,
  MOVE_NETWORK_LOSS,
  PROPOSE_COST,
  REGION_IDS,
  REGIONS,
  SEEK_PARTNER_COST,
  SEEK_PARTNER_MAX_AGE,
  WISH_CHILD_COST,
} from '../data/lifeActions.ts'
import { annualIncome, districtPrice, isRetired, landMoveCost, moveCost, proposeChance } from '../engine/game.ts'
import type { Action, GameState, LandId, RegionId } from '../engine/types.ts'
import { LAND_IDS } from '../data/lands.ts'
import { LAND_TEXT } from '../data/landText.ts'
import { cr, signedCr } from './format.ts'
import { ActButton, Badge, Card, SceneImage } from './parts.tsx'
import { familyLine } from './family.ts'
import { moveEstimate, regionImage, regionLine } from './regions.ts'
import styles from './ui.module.css'

interface Props {
  game: GameState
  dispatch: (action: Action) => void
}

/**
 * The partner's income as it is paid now (rules §20.4.1): the pension after 65, a transfer's raise while it lasts
 * (backlog CX-8). The saved income is only the base.
 */
function partnerIncomeText(game: GameState): string {
  const now = annualIncome(game).partner
  if (isRetired(game.age)) return `パートナーの年金 年${cr(now)}`
  const base = game.player.partner?.income ?? now
  return now === base ? `パートナーの収入 年${cr(now)}` : `パートナーの収入 年${cr(now)}（ふだんは年${cr(base)}）`
}

/**
 * Life actions the player chooses (rules §15.11): move, look for a partner, propose, checkup, exercise.
 * The picture shows where the player lives now; what each choice leads to is told in plain words.
 */
export function LifeActionsPanel({ game, dispatch }: Props) {
  const p = game.player
  const region = REGIONS[p.region]
  const years = p.regionTurns * 3
  const partner = p.partner
  const act = (actionId: string, option?: string): Action => ({ type: 'LIFE_ACTION', actionId, ...(option ? { option } : {}) })

  return (
    <Card title="人生の行動" aside="1ターンにそれぞれ1回。時間を進める前に選ぶ" image={regionImage(p.region)}>
      <p className={styles.lead}>
        {region.name}に住んで{years > 0 ? `${years}年` : 'いる'}。{region.description}
      </p>

      <h3 className={styles.subTitle}>住む地域</h3>
      {REGION_IDS.filter((id) => id !== p.region).map((id: RegionId) => (
        <div key={id} className={styles.assetRow}>
          <span>
            <span className={styles.jobName}>{REGIONS[id].name}に引っ越す</span>
            <span className={styles.jobReq}>
              {REGIONS[id].description}
              {regionLine(p.region, id)}。そこの住宅地のマスは {cr(districtPrice(game, 'homes', id))}
            </span>
            <MoveEstimate game={game} to={id} />
          </span>
          <span className={styles.salary}>{cr(moveCost(game))}</span>
          <ActButton game={game} action={act('move', id)} dispatch={dispatch} variant="ghost" showReason>
            引っ越す
          </ActButton>
        </div>
      ))}
      <p className={styles.note}>
        引っ越すと人脈が{Math.round(MOVE_NETWORK_LOSS * 100)}%減る。町のマスを持っていると、町の外へは引っ越せない（先に売る）。効き目は次の3年から。
      </p>

      {/* Another land (rules §21.4): the same cost; that land's town, as the world has changed it, becomes the one lived in. */}
      <h3 className={styles.subTitle}>住む土地</h3>
      {LAND_IDS.filter((id) => id !== p.land).map((id: LandId) => (
        <div key={id} className={styles.assetRow}>
          <span>
            <span className={styles.jobName}>{LAND_TEXT[id].moveLabel}</span>
            <span className={styles.jobReq}>
              {LAND_TEXT[id].day[0]}
              {LAND_TEXT[id].pillarReason ? `（${LAND_TEXT[id].pillarReason}）` : ''}
            </span>
          </span>
          <span className={styles.salary}>{landMoveCost(game) === 0 ? '今なら無料' : cr(landMoveCost(game))}</span>
          <ActButton game={game} action={act('move', id)} dispatch={dispatch} variant="ghost" showReason>
            移り住む
          </ActButton>
        </div>
      ))}
      <p className={styles.note}>今は{LAND_TEXT[p.land].name}に住んでいる。移ると町のマス目がその土地のものになり、活気は 30 から。費用と人脈の減りは引っ越しと同じで、住む地域は変わらない。</p>

      <h3 className={styles.subTitle}>パートナー</h3>
      {partner?.status === 'living' ? (
        <div className={styles.assetRow}>
          <span className={styles.partnerRow}>
            <SceneImage src={`/images/${PEOPLE[partner.personId].image}.webp`} alt={PEOPLE[partner.personId].name} fallbackClass={styles.sceneFallback} className={styles.partnerFace} />
            <span>
            <span className={styles.jobName}>{PEOPLE[partner.personId].name}と{partner.married ? '結婚して' : '一緒に'}暮らしている</span>
            <span className={styles.jobReq}>
              {partner.since}歳から。{PEOPLE[partner.personId].job}。{partnerIncomeText(game)}
            </span>
            {familyLine(game) ? <span className={styles.jobReq}>{familyLine(game)}</span> : null}
            </span>
          </span>
          <span className={styles.salary}>
            <Badge tone="accent">{partner.married ? '結婚' : '同居'}</Badge>
          </span>
        </div>
      ) : partner?.status === 'dating' ? (
        <div className={styles.assetRow}>
          <span className={styles.partnerRow}>
            <SceneImage src={`/images/${PEOPLE[partner.personId].image}.webp`} alt={PEOPLE[partner.personId].name} fallbackClass={styles.sceneFallback} className={styles.partnerFace} />
            <span>
            <span className={styles.jobName}>{PEOPLE[partner.personId].name}に一緒に暮らそうと言う</span>
            <span className={styles.jobReq}>
              {partner.since}歳から交際中。受け入れてもらえる見込み {Math.round(proposeChance(p.skills) * 100)}%（対人が高いほど上がる）。断られても交際は続く
            </span>
            </span>
          </span>
          <span className={styles.salary}>{cr(PROPOSE_COST)}</span>
          <ActButton game={game} action={act('propose')} dispatch={dispatch} variant="ghost" showReason>
            言う
          </ActButton>
        </div>
      ) : (
        <div className={styles.assetRow}>
          <span>
            <span className={styles.jobName}>出会いを探す</span>
            <span className={styles.jobReq}>
              次の3年で大きな出来事が起きなければ、出会いがある。{SEEK_PARTNER_MAX_AGE}歳まで
            </span>
          </span>
          <span className={styles.salary}>{cr(SEEK_PARTNER_COST)}</span>
          <ActButton game={game} action={act('seek_partner')} dispatch={dispatch} variant="ghost" showReason>
            探す
          </ActButton>
        </div>
      )}
      {partner?.status === 'living' ? (
        <div className={styles.assetRow}>
          <span>
            <span className={styles.jobName}>子どもを望む</span>
            <span className={styles.jobReq}>
              子どもを迎える。{CHILD_AGE_MIN}〜{CHILD_AGE_MAX}歳、{CHILDREN_MAX}人まで。育つ間は生活費が増え、20歳で自分の道を選ぶ
            </span>
          </span>
          <span className={styles.salary}>{cr(WISH_CHILD_COST)}</span>
          <ActButton game={game} action={act('wish_child')} dispatch={dispatch} variant="ghost" showReason>
            迎える
          </ActButton>
        </div>
      ) : null}

      <h3 className={styles.subTitle}>健康</h3>
      <div className={styles.assetRow}>
        <span>
          <span className={styles.jobName}>健診を受ける</span>
          <span className={styles.jobReq}>
            {p.checkupTurnsLeft > 0
              ? `効き目があと${p.checkupTurnsLeft}ターン残っている。病気になりにくく、なっても早く見つかって費用が半分`
              : `次の${CHECKUP_TURNS}ターン、病気になりにくく、なっても早く見つかって費用が半分`}
          </span>
        </span>
        <span className={styles.salary}>{cr(CHECKUP_COST)}</span>
        <ActButton game={game} action={act('checkup')} dispatch={dispatch} variant="ghost" showReason>
          受ける
        </ActButton>
      </div>
      <div className={styles.assetRow}>
        <span>
          <span className={styles.jobName}>運動の習慣</span>
          <span className={styles.jobReq}>
            {p.exercising
              ? `${p.exerciseTurns * 3}年続けている。病気とけがが起きにくい。続けるほど体に残る`
              : '続けている間、病気とけがが起きにくい。続けるほど体に残る'}
          </span>
        </span>
        <span className={styles.salary}>
          {p.exercising ? <Badge tone="accent">続けている</Badge> : `毎ターン ${cr(EXERCISE_COST_PER_TURN)}`}
        </span>
        {p.exercising ? (
          <ActButton game={game} action={act('exercise', 'stop')} dispatch={dispatch} variant="ghost" showReason>
            やめる
          </ActButton>
        ) : (
          <ActButton game={game} action={act('exercise', 'start')} dispatch={dispatch} variant="ghost" showReason>
            始める
          </ActButton>
        )}
      </div>
    </Card>
  )
}

/** 「今の働き方なら 年収 −120万Cr・生活費 −90万Cr（差し引き 年 −30万Cr）」 (Fable review F-9). */
function MoveEstimate({ game, to }: { game: GameState; to: RegionId }) {
  const e = moveEstimate(game, to)
  if (e.income === 0 && e.living === 0) return null
  return (
    <span className={`${styles.jobReq} ${e.net > 0 ? styles.up : e.net < 0 ? styles.down : ''}`}>
      今の働き方なら 年に 稼ぎ {signedCr(e.income)}・生活費 {signedCr(e.living)}（差し引き {signedCr(e.net)}）
    </span>
  )
}
