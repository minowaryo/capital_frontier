import { JOB_IDS, JOBS, SKILL_IDS, SKILL_MAX, SKILLS } from '../data/rules.ts'
import { annualSalary, isRetired, trainingCost } from '../engine/game.ts'
import type { Action, GameState } from '../engine/types.ts'
import { cr, signedCr } from './format.ts'
import { ActButton, Badge, Card, Meter } from './parts.tsx'
import styles from './ui.module.css'

interface Props {
  game: GameState
  dispatch: (action: Action) => void
}

export function CareerPanel({ game, dispatch }: Props) {
  const { player } = game
  const retired = isRetired(game.age)
  const training = player.pendingTraining

  return (
    <Card title="能力と仕事">
      <h3 className={styles.subTitle}>能力</h3>
      <p className={styles.muted}>
        {training
          ? `今ターンは${SKILLS[training].name}を学習中。3年後に +1 されます（学習は1ターン1回）。`
          : '学習は1ターン1回。費用は今の能力 × 100 万Cr で、3年後に +1 されます。'}
      </p>
      {SKILL_IDS.map((id) => {
        const level = player.skills[id]
        const pending = training === id ? 1 : 0
        return (
          <div key={id} className={styles.skillRow}>
            <span className={styles.jobName}>{SKILLS[id].name}</span>
            <Meter value={level} max={SKILL_MAX} pending={pending} label={`${SKILLS[id].name} ${level}/${SKILL_MAX}`} />
            <span className="num">{pending ? `${level}→${level + 1}` : level}</span>
            {training === id ? (
              <Badge tone="accent">学習中</Badge>
            ) : (
              <ActButton
                game={game}
                action={{ type: 'TRAIN_SKILL', skillId: id }}
                dispatch={dispatch}
                variant="ghost"
                showReason={training === null}
              >
                {level >= SKILL_MAX ? '上限' : `学ぶ ${cr(trainingCost(player.skills, id))}`}
              </ActButton>
            )}
          </div>
        )
      })}

      <h3 className={styles.subTitle}>{retired ? '仕事（65歳で定年。いまは年金生活）' : '仕事'}</h3>
      {!retired ? (
        <p className={styles.muted}>
          {player.changedJobThisTurn ? '今ターンはもう転職しました（転職は1ターン1回）。' : '能力が条件を満たせば転職できます（1ターン1回）。年収はいまの能力で計算した額です。'}
        </p>
      ) : null}
      <div className={styles.jobList}>
        {JOB_IDS.map((id) => {
          const job = JOBS[id]
          const current = player.jobId === id
          return (
            <div key={id} className={`${styles.jobRow} ${current ? styles.jobCurrent : ''}`}>
              <span>
                <span className={styles.jobName}>{job.name}</span>
                <span className={styles.jobReq}>
                  条件：{job.requirement ? `${SKILLS[job.requirement.skill].name} ${job.requirement.minLevel}以上` : 'なし'}
                  {job.requirement && player.skills[job.requirement.skill] < job.requirement.minLevel
                    ? `（あと${job.requirement.minLevel - player.skills[job.requirement.skill]}）`
                    : ''}
                </span>
              </span>
              <span className={styles.salary}>
                <span className={styles.statLabel}>年収 </span>
                {cr(annualSalary(game, id))}
                {!current && !retired ? (
                  <span className={styles.jobReq}>
                    今より {signedCr(annualSalary(game, id) - annualSalary(game, player.jobId))}
                  </span>
                ) : null}
              </span>
              {current ? (
                <Badge tone="accent">{retired ? '最後の職' : '就業中'}</Badge>
              ) : (
                <ActButton
                  game={game}
                  action={{ type: 'CHANGE_JOB', jobId: id }}
                  dispatch={dispatch}
                  variant="ghost"
                  showReason={false}
                >
                  転職
                </ActButton>
              )}
            </div>
          )
        })}
      </div>
    </Card>
  )
}
