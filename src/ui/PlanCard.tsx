import { useState } from 'react'
import { SIDE_MIN_TECH, SKILL_IDS, SKILL_MAX, SKILLS, TIME_PER_TURN } from '../data/rules.ts'
import { SHOPS } from '../data/possessions.ts'
import { annualIncome, applyAction, isRetired, networkGain, shopProjection, studyXpNeeded } from '../engine/game.ts'
import type { Action, GameState, Plan, SkillId } from '../engine/types.ts'
import { cr } from './format.ts'
import { Card, Meter } from './parts.tsx'
import styles from './ui.module.css'

interface Props {
  game: GameState
  dispatch: (action: Action) => void
}

type Slot = 'work' | 'study' | 'network' | 'side' | 'shop'
const SLOTS: { id: Slot; name: string }[] = [
  { id: 'work', name: '仕事' },
  { id: 'study', name: '学習' },
  { id: 'network', name: '人脈' },
  { id: 'side', name: '副業' },
  { id: 'shop', name: 'お店' },
]

/**
 * Time plan (rules §4.0): 10 hours per turn split into work, study, network and side business.
 * Each valid change is sent to the engine at once (SET_PLAN); while the hours do not add up to 10
 * the draft stays local and the previous plan keeps applying.
 */
export function PlanCard({ game, dispatch }: Props) {
  const [draft, setDraft] = useState<Plan | null>(null)
  const plan = draft ?? game.player.plan
  const { player } = game
  const used = plan.work + plan.study + plan.network + plan.side + plan.shop
  const free = TIME_PER_TURN - used
  const income = annualIncome(game, plan)
  const retired = isRetired(game.age)
  const sideLocked = player.skills.tech < SIDE_MIN_TECH

  const change = (next: Plan) => {
    const action: Action = { type: 'SET_PLAN', plan: next }
    if (applyAction(game, action).ok) {
      dispatch(action)
      setDraft(null)
    } else {
      setDraft(next)
    }
  }

  const effect: Record<Slot, string> = {
    work: retired
      ? '65歳からは効果なし（年金で暮らす）'
      : player.jobId === 'independent'
        ? `独立中は副業として稼ぐ`
        : player.jobId === 'unemployed'
          ? '今は職がない'
          : `給与 年${cr(income.salary)}（8時間で満額）`,
    study: `${SKILLS[plan.studyFocus].name}の経験 +${plan.study * (player.retraining ? 2 : 1)}/ターン${player.retraining ? '（学び直し中は2倍）' : ''}`,
    network: plan.network > 0 ? `人脈 +${networkGain(player.skills, plan.network)}/ターン（毎ターン1割減る）` : '人脈は毎ターン1割減る',
    side: sideLocked ? `技術${SIDE_MIN_TECH}からできる` : `副業 年${cr(income.side)}`,
    shop: shopText(game, plan),
  }
  // The shop row appears only while the player runs a shop (rules §15.3).
  const slots = SLOTS.filter((s) => s.id !== 'shop' || player.shops.length > 0 || plan.shop > 0)

  return (
    <Card title="時間の使い方" aside={`毎ターン${TIME_PER_TURN}時間。次のターンも同じ配分が続く`}>
      <div className={styles.planList}>
        {slots.map(({ id, name }) => {
          const value = plan[id]
          const plusOff = free <= 0 || (id === 'side' && sideLocked)
          return (
            <div key={id} className={styles.planRow}>
              <span className={styles.jobName}>{name}</span>
              <span className={styles.stepper}>
                <button
                  type="button"
                  className={styles.ghost}
                  disabled={value === 0}
                  aria-label={`${name}を1時間減らす`}
                  onClick={() => change({ ...plan, [id]: value - 1 })}
                >
                  −
                </button>
                <span className={`num ${styles.stepValue}`}>{value}</span>
                <button
                  type="button"
                  className={styles.ghost}
                  disabled={plusOff}
                  aria-label={`${name}を1時間増やす`}
                  onClick={() => change({ ...plan, [id]: value + 1 })}
                >
                  +
                </button>
              </span>
              <Meter value={value} max={TIME_PER_TURN} label={`${name} ${value}時間`} />
              <span className={styles.jobReq}>{effect[id]}</span>
            </div>
          )
        })}
      </div>

      <div className={styles.focusRow}>
        <span className={styles.statLabel}>学ぶ能力</span>
        <span className={styles.segmented} role="radiogroup" aria-label="学ぶ能力">
          {SKILL_IDS.map((id) => (
            <button
              key={id}
              type="button"
              role="radio"
              aria-checked={plan.studyFocus === id}
              className={plan.studyFocus === id ? styles.focusOn : styles.focusOff}
              disabled={player.skills[id] >= SKILL_MAX}
              onClick={() => change({ ...plan, studyFocus: id as SkillId })}
            >
              {SKILLS[id].name}
            </button>
          ))}
        </span>
      </div>

      {free !== 0 ? (
        <p className={`${styles.planWarn}`} role="status">
          {free > 0 ? `あと${free}時間を割り振ると反映されます。` : `${-free}時間多すぎます。`}
          今は前の配分（仕事{game.player.plan.work}・学習{game.player.plan.study}・人脈{game.player.plan.network}・副業
          {game.player.plan.side}
          {game.player.shops.length > 0 ? `・お店${game.player.plan.shop}` : ''}）のままです。
        </p>
      ) : (
        <p className={styles.muted}>
          経験が「2 × 今の能力」たまると能力が1上がる（{SKILLS[plan.studyFocus].name}：あと
          {Math.max(0, studyXpNeeded(player.skills[plan.studyFocus]) - player.studyXp[plan.studyFocus])}）。
        </p>
      )}
    </Card>
  )
}

function shopText(game: GameState, plan: Plan): string {
  // The hours go to the shop the player stands in; the others run on the hired people (rules §20.3).
  const shop = game.player.shops[0]
  if (!shop) return '店を持つと時間を割ける'
  const p = shopProjection(game, plan)
  if (!p) return ''
  return game.player.shops.length === 1
    ? `${SHOPS[shop.shopId].name}の利益 年${cr(p.profit)}`
    : `${SHOPS[shop.shopId].name}に立つ。店${game.player.shops.length}軒の利益 年${cr(p.profit)}`
}
