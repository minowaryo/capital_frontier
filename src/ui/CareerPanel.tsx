import { JOB_IDS, JOBS, NETWORK_MAX, RANKS, RUMOR_MIN_NETWORK, SKILL_IDS, SKILL_MAX, SKILLS } from '../data/rules.ts'
import { annualSalary, isCompanyJob, isRetired, nextRank, rankFor, studyXpNeeded } from '../engine/game.ts'
import type { Action, GameState } from '../engine/types.ts'
import { cr, signedCr } from './format.ts'
import { ActButton, Badge, Card, Meter } from './parts.tsx'
import styles from './ui.module.css'

interface Props {
  game: GameState
  dispatch: (action: Action) => void
}

/** Abilities, rank, network and jobs (rules §4.1–4.3, §5.1–5.2). Study itself is set in PlanCard. */
export function CareerPanel({ game, dispatch }: Props) {
  const { player } = game
  const retired = isRetired(game.age)
  const company = isCompanyJob(player.jobId)
  const next = nextRank(game)

  return (
    <Card title="能力と仕事">
      <h3 className={styles.subTitle}>能力</h3>
      {SKILL_IDS.map((id) => {
        const level = player.skills[id]
        const need = studyXpNeeded(level)
        return (
          <div key={id} className={styles.skillRow}>
            <span className={styles.jobName}>{SKILLS[id].name}</span>
            <Meter value={level} max={SKILL_MAX} label={`${SKILLS[id].name} ${level}/${SKILL_MAX}`} />
            <span className="num">{level}</span>
            <span className={styles.jobReq}>
              {level >= SKILL_MAX ? '上限' : `経験 ${player.studyXp[id]}/${need}`}
              {player.plan.studyFocus === id && player.plan.study > 0 ? ' ・学習中' : ''}
            </span>
          </div>
        )
      })}

      <h3 className={styles.subTitle}>役職と人脈</h3>
      <div className={styles.skillRow}>
        <span className={styles.jobName}>役職</span>
        {company && next ? (
          // Ten segments whatever the hours needed, so long requirements stay readable.
          <Meter
            value={Math.min(10, Math.floor((player.careerPoints * 10) / next.careerPoints))}
            max={10}
            label={`次の役職まで 仕事${player.careerPoints}/${next.careerPoints}時間`}
          />
        ) : (
          <span />
        )}
        <span>{company ? RANKS[player.rank].name : '—'}</span>
        <span className={styles.jobReq}>
          {!company
            ? '会社員の職に就くと役職がつく'
            : retired
              ? '定年後は昇進しない'
              : next
                ? `${RANKS[next.rank].name}まで：仕事 ${player.careerPoints}/${next.careerPoints}時間${next.minSocial > 0 ? `・対人${next.minSocial}以上` : ''}`
                : '最高の役職'}
        </span>
      </div>
      <div className={styles.skillRow}>
        <span className={styles.jobName}>人脈</span>
        <Meter value={Math.floor((player.network * 10) / NETWORK_MAX)} max={10} label={`人脈 ${player.network}/${NETWORK_MAX}`} />
        <span className="num">{player.network}</span>
        <span className={styles.jobReq}>
          続報が当たりやすくなり、引き抜きの誘いが来る。{player.network >= RUMOR_MIN_NETWORK ? '噂も届く' : `${RUMOR_MIN_NETWORK}以上で噂が届く`}
        </span>
      </div>

      <h3 className={styles.subTitle}>{retired ? '仕事（65歳で定年。いまは年金生活）' : '仕事'}</h3>
      {!retired ? (
        <p className={styles.muted}>
          {player.retraining
            ? '学び直し中は転職できません。3年後に事務職に就きます。'
            : player.changedJobThisTurn
              ? '今ターンはもう転職しました（転職は1ターン1回）。'
              : `能力が条件を満たせば転職できます（1ターン1回）。転職すると役職が1段下がります。${company ? '' : `いまは${JOBS[player.jobId].name}。`}`}
        </p>
      ) : null}
      <div className={styles.jobList}>
        {JOB_IDS.map((id) => {
          const job = JOBS[id]
          const current = player.jobId === id
          const missing = job.requirements.filter((r) => player.skills[r.skill] < r.minLevel)
          const salary = annualSalary(game, id)
          return (
            <div key={id} className={`${styles.jobRow} ${current ? styles.jobCurrent : ''}`}>
              <span>
                <span className={styles.jobName}>{job.name}</span>
                <span className={styles.jobReq}>
                  条件：
                  {job.requirements.length === 0
                    ? 'なし'
                    : job.requirements.map((r) => `${SKILLS[r.skill].name}${r.minLevel}以上`).join('・')}
                  {missing.length > 0
                    ? `（あと ${missing.map((r) => `${SKILLS[r.skill].name}${r.minLevel - player.skills[r.skill]}`).join('・')}）`
                    : ''}
                </span>
              </span>
              <span className={styles.salary}>
                <span className={styles.statLabel}>年収 </span>
                {cr(salary)}
                {!current && !retired ? (
                  <span className={styles.jobReq}>
                    {RANKS[rankFor(game, id)].name}・今より {signedCr(salary - annualSalary(game, player.jobId))}
                  </span>
                ) : null}
              </span>
              {current ? (
                <Badge tone="accent">{retired ? '最後の職' : '就業中'}</Badge>
              ) : (
                <ActButton game={game} action={{ type: 'CHANGE_JOB', jobId: id }} dispatch={dispatch} variant="ghost" showReason={false}>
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
