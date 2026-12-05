import { JOB_IDS, JOBS, SKILL_IDS, SKILL_MAX, SKILLS } from '../data/rules.ts'
import { annualSalary, isRetired, meetsJobRequirement, trainingCost } from '../engine/game.ts'
import type { Action, GameState } from '../engine/types.ts'
import { cr } from './format.ts'
import styles from './ui.module.css'

interface Props {
  game: GameState
  dispatch: (action: Action) => void
}

export function CareerPanel({ game, dispatch }: Props) {
  const { player } = game
  const retired = isRetired(game.age)

  return (
    <div className={styles.panel}>
      <h2>能力と仕事</h2>
      <h3>能力（学習は1ターン1回、3年後に +1。費用は今の能力 × 100）</h3>
      <table className={styles.table}>
        <tbody>
          {SKILL_IDS.map((id) => {
            const pending = player.pendingTraining === id
            return (
              <tr key={id}>
                <th>{SKILLS[id].name}</th>
                <td className="num">
                  {player.skills[id]}
                  {pending ? <span className={styles.up}> → {player.skills[id] + 1}</span> : null}
                </td>
                <td>
                  <button
                    type="button"
                    disabled={player.pendingTraining !== null || player.skills[id] >= SKILL_MAX}
                    onClick={() => dispatch({ type: 'TRAIN_SKILL', skillId: id })}
                  >
                    {pending ? '学習中' : `学ぶ（${cr(trainingCost(player.skills, id))}）`}
                  </button>
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>

      <h3>{retired ? '定年退職済み（年金生活）' : '仕事（転職は1ターン1回）'}</h3>
      <table className={styles.table}>
        <thead>
          <tr>
            <th>職業</th>
            <th>条件</th>
            <th className="num">今の年収</th>
            <th></th>
          </tr>
        </thead>
        <tbody>
          {JOB_IDS.map((id) => {
            const job = JOBS[id]
            const current = player.jobId === id
            const eligible = meetsJobRequirement(id, player.skills)
            return (
              <tr key={id}>
                <td>
                  {current ? <strong>▶ {job.name}</strong> : job.name}
                </td>
                <td className={eligible ? '' : styles.muted}>
                  {job.requirement ? `${SKILLS[job.requirement.skill].name} ${job.requirement.minLevel}以上` : 'なし'}
                </td>
                <td className={`num ${eligible ? '' : styles.muted}`} title={job.formula}>
                  {cr(annualSalary(game, id))}
                </td>
                <td>
                  {current ? (
                    <span className={styles.muted}>就業中</span>
                  ) : (
                    <button
                      type="button"
                      disabled={retired || !eligible || player.changedJobThisTurn}
                      onClick={() => dispatch({ type: 'CHANGE_JOB', jobId: id })}
                    >
                      転職
                    </button>
                  )}
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}
